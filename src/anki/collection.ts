import { DECK_SEPARATOR } from '@/domain/deckTree';
import { CardState, type CardSchedule, type Millis, type Rating } from '@/domain/types';

import { toSchedule, type ProgressRow } from './progress';
import { protoNumber, protoString } from './protobuf';

export interface AnkiTemplate {
  ord: number;
  name: string;
  front: string;
  back: string;
}
export interface AnkiNotetype {
  id: number;
  name: string;
  isCloze: boolean;
  css: string;
  fields: string[];
  templates: AnkiTemplate[];
}
export interface AnkiDeck {
  id: number;
  name: string;
}
export interface AnkiNote {
  id: number;
  guid: string;
  notetypeId: number;
  fields: string[];
  /** Separated by spaces, as in Anki. */
  tags?: string;
}
export interface AnkiCard {
  noteId: number;
  deckId: number;
  ord: number;
  position: number;
  suspended: boolean;
  /** Marked in Anki, in any colour. */
  flagged?: boolean;
  /** Progress made in Anki, or null for a new card. */
  schedule: CardSchedule | null;
}
export interface AnkiCollection {
  notetypes: AnkiNotetype[];
  decks: AnkiDeck[];
  notes: AnkiNote[];
  cards: AnkiCard[];
  /** Earlier answers, oldest first. */
  reviews: AnkiReview[];
}
export interface AnkiReview {
  noteId: number;
  ord: number;
  rating: Rating;
  at: Millis;
  duration: Millis;
  previousState: CardState;
}

/** The only query capability needed from the exported SQLite file. */
export interface CollectionReader {
  all<T>(sql: string): Promise<T[]>;
}

/**
 * Makes an exported database readable by plain SQLite, in place:
 * - Recent exports are in WAL mode, which cannot be opened from memory. The two header bytes switch
 *   the file back to a rollback journal; an export is complete, so no log is lost.
 * - Names use Anki's own `unicase` collation, and SQLite refuses to open such tables. The built-in
 *   `nocase ` has the same length, so the layout stays. Only the order of name indexes could differ,
 *   and nothing here searches by name.
 */
export function makeReadable(database: Uint8Array): Uint8Array {
  database.set([1, 1], 18);
  const custom = new TextEncoder().encode('COLLATE unicase');
  const builtIn = new TextEncoder().encode('COLLATE nocase ');
  for (let at = database.indexOf(custom[0]); at !== -1; at = database.indexOf(custom[0], at + 1)) {
    if (custom.every((byte, i) => database[at + i] === byte)) database.set(builtIn, at);
  }
  return database;
}

const SUSPENDED = -1;

export async function readCollection(db: CollectionReader): Promise<AnkiCollection> {
  const tables = await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
  const isModern = tables.some((table) => table.name === 'notetypes');
  const { notetypes, decks } = await (isModern ? readModernSchema(db) : readLegacySchema(db));

  const notes = await db.all<{ id: number; guid: string; mid: number; flds: string; tags: string }>(
    'SELECT id, guid, mid, flds, tags FROM notes',
  );
  // `odid` is the home deck of a card that sits in a filtered deck at export time.
  const rows = await db.all<Omit<AnkiCard, 'suspended' | 'flagged' | 'schedule'> & ProgressRow & { flags: number }>(
    `SELECT nid AS noteId, CASE WHEN odid != 0 THEN odid ELSE did END AS deckId, ord,
            CASE WHEN type = 0 THEN due ELSE 0 END AS position,
            type, queue, CASE WHEN odid != 0 AND odue != 0 THEN odue ELSE due END AS due,
            ivl, factor, reps, lapses, data, flags
     FROM cards ORDER BY position, id`,
  );
  const created = (await db.all<{ crt: number }>('SELECT crt FROM col'))[0]?.crt ?? 0;
  const known = new Map(notetypes.map((notetype) => [notetype.id, notetype]));
  const noteTypes = new Map(notes.map((note) => [note.id, known.get(note.mid)]));
  // A damaged collection can have cards that lost their note, note type or template: nothing to show.
  const isUsable = (row: { noteId: number; ord: number }) => {
    const notetype = noteTypes.get(row.noteId);
    return notetype !== undefined && (notetype.isCloze || notetype.templates.some((template) => template.ord === row.ord));
  };
  const cards = rows.filter(isUsable).map((row) => ({
    noteId: row.noteId,
    deckId: row.deckId,
    ord: row.ord,
    position: row.position,
    suspended: row.queue === SUSPENDED,
    // The lower three bits are the colour; Anki keeps the rest for itself.
    flagged: (row.flags & 7) !== 0,
    schedule: toSchedule(row, created),
  }));
  const used = new Set(cards.map((card) => card.deckId));
  const named = new Set(decks.map((deck) => deck.id));
  const lost = [...used].filter((id) => !named.has(id)).map((id) => ({ id, name: 'Imported' }));
  return {
    notetypes,
    decks: [...decks.filter((deck) => used.has(deck.id)), ...lost],
    notes: notes.filter((note) => known.has(note.mid)).map((note) => ({
      id: note.id,
      guid: note.guid,
      notetypeId: note.mid,
      fields: note.flds.split('\x1f'),
      tags: note.tags.trim(),
    })),
    cards,
    reviews: tables.some((table) => table.name === 'revlog') ? await readReviews(db) : [],
  };
}

/** Anki's kinds of reviews; the others are changes made by hand, not answers. */
const REVIEW_KINDS = [CardState.Learning, CardState.Review, CardState.Relearning];

async function readReviews(db: CollectionReader): Promise<AnkiReview[]> {
  const rows = await db.all<Omit<AnkiReview, 'previousState'> & { card: number; type: number }>(
    `SELECT r.cid AS card, c.nid AS noteId, c.ord, r.ease AS rating, r.id AS at, r.time AS duration, r.type
     FROM revlog r JOIN cards c ON c.id = r.cid WHERE r.ease BETWEEN 1 AND 4 AND r.type BETWEEN 0 AND 3 ORDER BY r.id`,
  );
  const seen = new Set<number>();
  return rows.map(({ card, type, ...review }) => {
    const isFirst = !seen.has(card);
    seen.add(card);
    return { ...review, previousState: isFirst ? CardState.New : (REVIEW_KINDS[type] ?? CardState.Review) };
  });
}

type Schema = Pick<AnkiCollection, 'notetypes' | 'decks'>;

interface LegacyModel {
  id: number | string;
  name: string;
  type: number;
  css: string;
  flds: { name: string; ord: number }[];
  tmpls: { name: string; ord: number; qfmt: string; afmt: string }[];
}

async function readLegacySchema(db: CollectionReader): Promise<Schema> {
  const [row] = await db.all<{ models: string; decks: string }>('SELECT models, decks FROM col');
  const models = Object.values(JSON.parse(row.models) as Record<string, LegacyModel>);
  const decks = Object.values(JSON.parse(row.decks) as Record<string, { id: number; name: string }>);
  return {
    notetypes: models.map((model) => ({
      id: Number(model.id),
      name: model.name,
      isCloze: model.type === 1,
      css: model.css,
      fields: [...model.flds].sort(byOrd).map((field) => field.name),
      templates: [...model.tmpls].sort(byOrd).map((template) => ({
        ord: template.ord,
        name: template.name,
        front: template.qfmt,
        back: template.afmt,
      })),
    })),
    decks: decks.map((deck) => ({ id: Number(deck.id), name: deck.name })),
  };
}

async function readModernSchema(db: CollectionReader): Promise<Schema> {
  const [notetypes, fields, templates, decks] = [
    await db.all<{ id: number; name: string; config: Uint8Array }>(
      'SELECT id, name, config FROM notetypes',
    ),
    await db.all<{ ntid: number; ord: number; name: string }>(
      'SELECT ntid, ord, name FROM fields',
    ),
    await db.all<{ ntid: number; ord: number; name: string; config: Uint8Array }>(
      'SELECT ntid, ord, name, config FROM templates',
    ),
    await db.all<AnkiDeck>('SELECT id, name FROM decks'),
  ];
  return {
    notetypes: notetypes.map((notetype) => ({
      id: notetype.id,
      name: notetype.name,
      isCloze: protoNumber(notetype.config, 1) === 1,
      css: protoString(notetype.config, 3),
      fields: fields
        .filter((field) => field.ntid === notetype.id)
        .sort(byOrd)
        .map((field) => field.name),
      templates: templates
        .filter((template) => template.ntid === notetype.id)
        .sort(byOrd)
        .map((template) => ({
          ord: template.ord,
          name: template.name,
          front: protoString(template.config, 1),
          back: protoString(template.config, 2),
        })),
    })),
    decks: decks.map((deck) => ({ id: deck.id, name: deck.name.replaceAll('\x1f', DECK_SEPARATOR) })),
  };
}

const byOrd = (a: { ord: number }, b: { ord: number }) => a.ord - b.ord;
