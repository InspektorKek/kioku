import type { AnkiNotetype } from '@/anki/collection';
import { endOfStudyDay, startOfStudyDay } from '@/domain/studyDay';
import { CardState, type CardSchedule, type Millis, Rating } from '@/domain/types';

import { unlockAfterAnswer } from './courseRepository';
import { placeholders, type Database, type SqlWriter } from './database';

export interface StudyCard {
  id: number;
  ord: number;
  mediaKey: string | null;
  /** Part of a course, which teaches a new card before it asks. */
  isCourse: boolean;
  notetype: Pick<AnkiNotetype, 'name' | 'isCloze' | 'css' | 'fields' | 'templates'>;
  fields: string[];
  tags: string;
  /** Full name of its deck. */
  deck: string;
  flagged: boolean;
  schedule: CardSchedule;
}

/** Cards to go through again whatever their schedule: marked by the user, or forgotten several times lately. */
export type PracticeKind = 'flagged' | 'difficult';

export interface Answer {
  cardId: number;
  rating: Rating;
  previous: CardSchedule;
  next: CardSchedule;
  answeredAt: Millis;
  duration: Millis;
}

export interface StudyRepository {
  /** Next card for the given decks, or null when nothing is left for today. */
  nextCard(deckIds: readonly number[], now: Millis, newCardsLeft: number): Promise<StudyCard | null>;
  card(id: number): Promise<StudyCard | null>;
  answer(answer: Answer): Promise<void>;
  /** Takes back this answer and returns whether it could: not when the card was studied again since, on another device. */
  undo(cardId: number, answeredAt: Millis): Promise<boolean>;
  setSuspended(cardId: number, suspended: boolean): Promise<void>;
  /** Puts the card off until that time; 0 brings it back. */
  bury(cardId: number, until: Millis): Promise<void>;
  setFlagged(cardId: number, flagged: boolean): Promise<void>;
  /** Ids of the cards to practise, the ones that need it most first. */
  practice(deckIds: readonly number[], kind: PracticeKind, now: Millis): Promise<number[]>;
}

/** When only learning cards are left, show them up to 20 minutes early instead of making you wait. */
const LEARN_AHEAD: Millis = 20 * 60_000;

/** A difficult card was forgotten this often in this time. */
export const DIFFICULT = { times: 2, days: 30 };

export function createStudyRepository(db: Database): StudyRepository {
  const card = async (id: number) => {
    const row = await db.first<StudyRow>(`${STUDY_SELECT} WHERE c.id = ?`, [id]);
    return row ? toStudyCard(row) : null;
  };

  return {
    card,

    async nextCard(deckIds, now, newCardsLeft) {
      const inDecks = `deck_id IN (${placeholders(deckIds)}) AND suspended = 0 AND buried_until <= ?`;
      const learning = `state IN (${CardState.Learning}, ${CardState.Relearning})`;
      const pick = (where: string, order: string, params: number[]) =>
        db.first<{ id: number }>(
          `SELECT id FROM cards WHERE ${inDecks} AND ${where} ORDER BY ${order} LIMIT 1`,
          [...deckIds, now, ...params],
        );
      const next =
        (await pick(`${learning} AND due <= ?`, 'due, id', [now])) ??
        (await pick(`state = ${CardState.Review} AND due < ?`, 'due, id', [endOfStudyDay(now)])) ??
        (newCardsLeft > 0 ? await pick(`state = ${CardState.New} AND deck_id IN (SELECT id FROM decks WHERE locked = 0)`, 'position, id', []) : null) ??
        (await pick(`${learning} AND due <= ?`, 'due, id', [now + LEARN_AHEAD]));
      return next ? card(next.id) : null;
    },

    answer: ({ cardId, rating, previous, next, answeredAt, duration }) =>
      db.transaction(async (tx) => {
        await writeSchedule(tx, cardId, next, answeredAt);
        await tx.run(
          `INSERT INTO reviews (card_id, rating, reviewed_at, duration, previous_state, previous)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [cardId, rating, answeredAt, duration, previous.state, JSON.stringify(previous)],
        );
        await unlockAfterAnswer(tx, cardId);
      }),

    undo: (cardId, answeredAt) =>
      db.transaction(async (tx) => {
        const last = await tx.first<{ id: number; at: Millis; previous: string }>(
          'SELECT id, reviewed_at AS at, previous FROM reviews WHERE card_id = ? ORDER BY reviewed_at DESC, id DESC LIMIT 1',
          [cardId],
        );
        if (last?.at !== answeredAt) return false;
        await writeSchedule(tx, cardId, JSON.parse(last.previous) as CardSchedule, Date.now());
        await tx.run('DELETE FROM reviews WHERE id = ?', [last.id]);
        return true;
      }),

    setSuspended: (cardId, suspended) =>
      db.transaction(async (tx) => {
        await tx.run('UPDATE cards SET suspended = ?, changed = ? WHERE id = ?', [suspended ? 1 : 0, Date.now(), cardId]);
      }),

    bury: (cardId, until) =>
      db.transaction(async (tx) => {
        await tx.run('UPDATE cards SET buried_until = ?, bury_changed = ? WHERE id = ?', [until, Date.now(), cardId]);
      }),

    setFlagged: (cardId, flagged) =>
      db.transaction(async (tx) => {
        await tx.run('UPDATE cards SET flagged = ?, flag_changed = ? WHERE id = ?', [flagged ? 1 : 0, Date.now(), cardId]);
      }),

    async practice(deckIds, kind, now) {
      const inDecks = `c.deck_id IN (${placeholders(deckIds)}) AND c.suspended = 0`;
      const rows =
        kind === 'flagged'
          ? await db.all<{ id: number }>(`SELECT c.id FROM cards c WHERE ${inDecks} AND c.flagged = 1 ORDER BY c.flag_changed, c.id`, deckIds)
          : await db.all<{ id: number }>(
              `SELECT c.id FROM reviews r JOIN cards c ON c.id = r.card_id
               WHERE ${inDecks} AND r.rating = ${Rating.Again} AND r.reviewed_at >= ?
               GROUP BY c.id HAVING COUNT(*) >= ${DIFFICULT.times} ORDER BY COUNT(*) DESC, c.id`,
              [...deckIds, startOfStudyDay(now, -DIFFICULT.days)],
            );
      return rows.map((row) => row.id);
    },
  };
}

interface StudyRow extends CardSchedule {
  id: number;
  ord: number;
  flagged: number;
  mediaKey: string | null;
  course: string | null;
  values: string;
  tags: string;
  deck: string;
  notetype: string;
  isCloze: number;
  css: string;
  fieldNames: string;
  templates: string;
}

const STUDY_SELECT = `
  SELECT c.id, c.ord, c.flagged, c.state, c.due, c.stability, c.difficulty, c.reps, c.lapses,
    c.scheduled_days AS scheduledDays, c.learning_steps AS learningSteps, c.last_review AS lastReview,
    n.fields AS "values", n.media_key AS mediaKey, n.tags,
    (SELECT course FROM decks WHERE id = c.deck_id) AS course,
    (SELECT name FROM decks WHERE id = c.deck_id) AS deck,
    t.name AS notetype, t.is_cloze AS isCloze, t.css, t.fields AS fieldNames, t.templates
  FROM cards c JOIN notes n ON n.id = c.note_id JOIN notetypes t ON t.id = n.notetype_id`;

function toStudyCard(row: StudyRow): StudyCard {
  const { state, due, stability, difficulty, reps, lapses, scheduledDays, learningSteps, lastReview } = row;
  return {
    id: row.id,
    ord: row.ord,
    mediaKey: row.mediaKey,
    isCourse: row.course !== null,
    notetype: {
      name: row.notetype,
      isCloze: row.isCloze === 1,
      css: row.css,
      fields: JSON.parse(row.fieldNames),
      templates: JSON.parse(row.templates),
    },
    fields: JSON.parse(row.values),
    tags: row.tags,
    deck: row.deck,
    flagged: row.flagged === 1,
    schedule: { state, due, stability, difficulty, reps, lapses, scheduledDays, learningSteps, lastReview },
  };
}

async function writeSchedule(tx: SqlWriter, cardId: number, s: CardSchedule, changed: Millis): Promise<void> {
  await tx.run(
    `UPDATE cards SET state = ?, due = ?, stability = ?, difficulty = ?, scheduled_days = ?,
       learning_steps = ?, reps = ?, lapses = ?, last_review = ?, changed = ? WHERE id = ?`,
    [s.state, s.due, s.stability, s.difficulty, s.scheduledDays, s.learningSteps, s.reps, s.lapses, s.lastReview, changed, cardId],
  );
}
