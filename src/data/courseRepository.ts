import type { AnkiCollection } from '@/anki/collection';
import { COURSES, KNOWN_TO_UNLOCK, type CourseId } from '@/domain/courses';
import { stageOf, STAGES, type StageCounts } from '@/domain/stages';
import type { CardSchedule } from '@/domain/types';

import { placeholders, type Database, type SqlWriter } from './database';
import { assertNameIsFree, ensureDeck } from './deckRepository';
import { IS_KNOWN } from './known';
import { writeCollection } from './noteRepository';

export interface CourseRepository {
  /** Adds the course with only its first level open, and returns the id of its deck. */
  install(id: CourseId, collection: AnkiCollection): Promise<number>;
  /** Opens a level out of turn: the user may know what comes before it. */
  openLevel(deckId: number): Promise<void>;
  /** How many cards of these decks are at each stage. Cards before their lesson are at none. */
  stages(deckIds: readonly number[]): Promise<StageCounts>;
}

export function createCourseRepository(db: Database): CourseRepository {
  return {
    install: (id, collection) =>
      db.transaction(async (tx) => {
        const { title } = COURSES.find((course) => course.id === id)!;
        await assertNameIsFree(tx, title);
        const root = await ensureDeck(tx, title);
        await writeCollection(tx, collection, { mediaKey: null, keepProgress: false }, () => {});
        await tx.run("UPDATE decks SET course = ?, locked = id != ? WHERE id = ? OR substr(name, 1, length(?)) = ?", [
          id, root, root, `${title}::`, `${title}::`,
        ]);
        await openLevelAfter(tx, id, root);
        return root;
      }),

    async stages(deckIds) {
      const rows = await db.all<Pick<CardSchedule, 'state' | 'scheduledDays'> & { count: number }>(
        `SELECT state, scheduled_days AS scheduledDays, COUNT(*) AS count FROM cards
         WHERE deck_id IN (${placeholders(deckIds)}) AND suspended = 0 GROUP BY state, scheduled_days`,
        deckIds,
      );
      const counts = Object.fromEntries(STAGES.map(({ name }) => [name, 0])) as StageCounts;
      for (const row of rows) {
        const stage = stageOf(row);
        if (stage) counts[stage] += row.count;
      }
      return counts;
    },

    openLevel: (deckId) =>
      db.transaction(async (tx) => {
        await tx.run('UPDATE decks SET locked = 0 WHERE id = ? AND course IS NOT NULL', [deckId]);
      }),
  };
}

/** Opens the level after the card's one once that is known well enough. */
export async function unlockAfterAnswer(tx: SqlWriter, cardId: number): Promise<void> {
  const deck = await tx.first<{ id: number; course: CourseId | null }>(
    'SELECT d.id, d.course FROM cards c JOIN decks d ON d.id = c.deck_id WHERE c.id = ?',
    [cardId],
  );
  if (!deck?.course) return;
  const level = await tx.first<{ total: number; known: number }>(
    `SELECT COUNT(*) AS total, SUM(${IS_KNOWN}) AS known FROM cards c JOIN decks d ON d.id = c.deck_id
     WHERE c.suspended = 0 AND d.id = ?`,
    [deck.id],
  );
  if (level && level.known >= level.total * KNOWN_TO_UNLOCK) await openLevelAfter(tx, deck.course, deck.id);
}

/** Levels were created in the order they open. */
const openLevelAfter = (tx: SqlWriter, course: CourseId, deckId: number) =>
  tx.run('UPDATE decks SET locked = 0 WHERE id = (SELECT MIN(id) FROM decks WHERE course = ? AND id > ?)', [course, deckId]);
