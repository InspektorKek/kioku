import { buildDeckTree, DECK_SEPARATOR, rootNameOf, type DeckNode, type DeckRow } from '@/domain/deckTree';
import { endOfStudyDay, startOfStudyDay } from '@/domain/studyDay';
import { CardState, type Millis } from '@/domain/types';

import type { Database, SqlWriter } from './database';
import { IS_KNOWN } from './known';
import { unusedMediaAfter } from './mediaKeys';

export class DeckNameTakenError extends Error {
  constructor(name: string) {
    super(`A deck named “${name}” already exists.`);
  }
}

export interface DeckRepository {
  tree(now: Millis): Promise<DeckNode[]>;
  /** The deck of the newest review. */
  lastStudied(): Promise<number | null>;
  create(name: string): Promise<number>;
  /** The id of the deck with this name; creates it if it is missing. */
  ensure(name: string): Promise<number>;
  rename(id: number, title: string): Promise<void>;
  setNewPerDay(id: number, limit: number): Promise<void>;
  /** Remembers where the deck can be found again. */
  setSource(name: string, source: string, version: string | null): Promise<void>;
  /** Deletes the deck with its subdecks and returns the media folders nothing refers to any more. */
  remove(id: number): Promise<string[]>;
}

export function createDeckRepository(db: Database): DeckRepository {
  return {
    async tree(now) {
      const [rows, introduced] = await Promise.all([
        db.all<DeckRow>(COUNTS_SQL, [endOfStudyDay(now), endOfStudyDay(now), now]),
        db.all<{ name: string; count: number }>(INTRODUCED_SQL, [startOfStudyDay(now)]),
      ]);
      const introducedByRoot = new Map<string, number>();
      for (const { name, count } of introduced) {
        const root = rootNameOf(name);
        introducedByRoot.set(root, (introducedByRoot.get(root) ?? 0) + count);
      }
      return buildDeckTree(rows, introducedByRoot);
    },

    async lastStudied() {
      const row = await db.first<{ id: number }>(
        'SELECT c.deck_id AS id FROM reviews r JOIN cards c ON c.id = r.card_id ORDER BY r.reviewed_at DESC LIMIT 1',
      );
      return row?.id ?? null;
    },

    create: (name) =>
      db.transaction(async (tx) => {
        await assertNameIsFree(tx, name);
        return ensureDeck(tx, name);
      }),

    setSource: (name, source, version) =>
      db.transaction(async (tx) => {
        await tx.run('UPDATE decks SET source = ?, source_version = ? WHERE name = ?', [source, version, name]);
      }),

    ensure: (name) => db.transaction((tx) => ensureDeck(tx, name)),

    rename: (id, title) =>
      db.transaction(async (tx) => {
        const name = await nameOf(tx, id);
        const next = [...name.split(DECK_SEPARATOR).slice(0, -1), title].join(DECK_SEPARATOR);
        if (next === name) return;
        await assertNameIsFree(tx, next);
        await tx.run(
          `UPDATE decks SET name = ? || substr(name, length(?) + 1) WHERE id = ? OR ${IS_DESCENDANT}`,
          [next, name, id, ...descendantOf(name)],
        );
        // A title with `::` moves the deck, possibly under a parent that does not exist yet.
        await ensureDeck(tx, next);
      }),

    setNewPerDay: (id, limit) =>
      db.transaction(async (tx) => {
        const root = rootNameOf(await nameOf(tx, id));
        await tx.run('UPDATE decks SET new_per_day = ? WHERE name = ?', [limit, root]);
      }),

    remove: (id) =>
      db.transaction(async (tx) => {
        const name = await nameOf(tx, id);
        return unusedMediaAfter(tx, async () => {
          const scope = [id, ...descendantOf(name)];
          // Remembered, or another device would bring them back.
          await tx.run(
            `INSERT INTO deletions (guid, ord, deleted_at)
             SELECT n.guid, c.ord, ? FROM cards c JOIN notes n ON n.id = c.note_id
             WHERE c.deck_id IN (SELECT id FROM decks WHERE id = ? OR ${IS_DESCENDANT})
             ON CONFLICT (guid, ord) DO UPDATE SET deleted_at = excluded.deleted_at`,
            [Date.now(), ...scope],
          );
          await tx.run(`DELETE FROM decks WHERE id = ? OR ${IS_DESCENDANT}`, scope);
          await tx.run(DELETE_NOTES_WITHOUT_CARDS);
        });
      }),
  };
}

export const DELETE_NOTES_WITHOUT_CARDS = 'DELETE FROM notes WHERE id NOT IN (SELECT note_id FROM cards)';

/** Returns the id of the deck, creating it and any missing parents. */
export async function ensureDeck(tx: SqlWriter, name: string): Promise<number> {
  const parts = name.split(DECK_SEPARATOR);
  for (let depth = 1; depth <= parts.length; depth++) {
    await tx.run('INSERT INTO decks (name) VALUES (?) ON CONFLICT (name) DO NOTHING', [
      parts.slice(0, depth).join(DECK_SEPARATOR),
    ]);
  }
  const row = await tx.first<{ id: number }>('SELECT id FROM decks WHERE name = ?', [name]);
  if (!row) throw new Error(`Deck “${name}” was not created`);
  return row.id;
}

const COUNTS_SQL = `
  SELECT d.id, d.name, d.new_per_day AS newPerDay,
    COUNT(c.id) AS total,
    d.course, d.locked = 1 AS locked, d.source, d.source_version AS sourceVersion,
    COALESCE(SUM(${IS_KNOWN}), 0) AS known,
    COALESCE(SUM(d.locked = 0 AND c.is_ready AND c.state = ${CardState.New}), 0) AS new,
    COALESCE(SUM(c.is_ready AND c.state IN (${CardState.Learning}, ${CardState.Relearning}) AND c.due < ?), 0) AS learning,
    COALESCE(SUM(c.is_ready AND c.state = ${CardState.Review} AND c.due < ?), 0) AS review
  FROM decks d LEFT JOIN (SELECT *, suspended = 0 AND buried_until <= ? AS is_ready FROM cards) c ON c.deck_id = d.id
  GROUP BY d.id`;

const INTRODUCED_SQL = `
  SELECT d.name, COUNT(*) AS count
  FROM reviews r JOIN cards c ON c.id = r.card_id JOIN decks d ON d.id = c.deck_id
  WHERE r.reviewed_at >= ? AND r.previous_state = ${CardState.New}
  GROUP BY d.id`;

/** Compares a prefix instead of using LIKE, where `%` and `_` in a name would be wildcards. */
const IS_DESCENDANT = 'substr(name, 1, length(?)) = ?';
const descendantOf = (name: string) => {
  const prefix = name + DECK_SEPARATOR;
  // SQLite measures the prefix itself: it counts code points, JavaScript counts UTF-16 units.
  return [prefix, prefix] as const;
};

async function nameOf(tx: SqlWriter, id: number): Promise<string> {
  const row = await tx.first<{ name: string }>('SELECT name FROM decks WHERE id = ?', [id]);
  if (!row) throw new Error('This deck no longer exists.');
  return row.name;
}

export async function assertNameIsFree(tx: SqlWriter, name: string): Promise<void> {
  if (name.split(DECK_SEPARATOR).some((part) => part.trim() === '')) throw new Error('Enter a name for the deck.');
  if (await tx.first('SELECT 1 FROM decks WHERE name = ?', [name])) throw new DeckNameTakenError(name);
}
