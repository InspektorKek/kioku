import { startOfStudyDay } from '@/domain/studyDay';
import { CardState, Rating, type Millis } from '@/domain/types';

import type { Database } from './database';

export interface CardMix {
  new: number;
  learning: number;
  young: number;
  mature: number;
  suspended: number;
}
export interface Stats {
  today: { reviews: number; duration: Millis };
  /** Share of successful reviews of already learned cards over 30 days, or null without data. */
  retention: number | null;
  streak: number;
  /** Oldest day first, today last. */
  history: number[];
  /** Cards due per day, today (with overdue) first. */
  forecast: number[];
  cards: CardMix;
  /** Average answer time, used to estimate how long today's cards will take. */
  averageAnswer: Millis;
}

export interface StatsRepository {
  overview(now: Millis): Promise<Stats>;
}

export const HISTORY_DAYS = 14;
export const FORECAST_DAYS = 7;
const RETENTION_DAYS = 30;
const DEFAULT_ANSWER_TIME: Millis = 8_000;
/** The interval at which Anki calls a card "mature". */
const MATURE_DAYS = 21;

export function createStatsRepository(db: Database): StatsRepository {
  return {
    async overview(now) {
      const [reviews, retention, due, cards] = await Promise.all([
        db.all<{ at: Millis; duration: Millis }>('SELECT reviewed_at AS at, duration FROM reviews'),
        db.first<{ total: number; passed: number | null }>(
          `SELECT COUNT(*) AS total, SUM(rating > ${Rating.Again}) AS passed FROM reviews
           WHERE previous_state = ${CardState.Review} AND reviewed_at >= ?`,
          [startOfStudyDay(now, -RETENTION_DAYS)],
        ),
        db.all<{ due: Millis }>(
          `SELECT MAX(due, buried_until) AS due FROM cards WHERE suspended = 0 AND state != ${CardState.New} AND MAX(due, buried_until) < ?`,
          [startOfStudyDay(now, FORECAST_DAYS)],
        ),
        db.first<CardMix>(MIX_SQL),
      ]);
      const byDay = new Map<Millis, number>();
      for (const { at } of reviews) {
        const day = startOfStudyDay(at);
        byDay.set(day, (byDay.get(day) ?? 0) + 1);
      }
      const today = startOfStudyDay(now);
      const todays = reviews.filter((review) => review.at >= today);
      const recent = reviews.slice(-500);
      return {
        today: { reviews: todays.length, duration: sum(todays.map((review) => review.duration)) },
        retention: retention?.total ? (retention.passed ?? 0) / retention.total : null,
        streak: streakLength(byDay, now),
        history: Array.from({ length: HISTORY_DAYS }, (_, i) =>
          byDay.get(startOfStudyDay(now, i - HISTORY_DAYS + 1)) ?? 0,
        ),
        forecast: Array.from({ length: FORECAST_DAYS }, (_, i) => {
          const from = i === 0 ? -Infinity : startOfStudyDay(now, i);
          const to = startOfStudyDay(now, i + 1);
          return due.filter((card) => card.due >= from && card.due < to).length;
        }),
        cards: cards ?? { new: 0, learning: 0, young: 0, mature: 0, suspended: 0 },
        averageAnswer: recent.length
          ? sum(recent.map((review) => review.duration)) / recent.length
          : DEFAULT_ANSWER_TIME,
      };
    },
  };
}

/** Consecutive days with reviews. Today does not break the streak until it is over. */
function streakLength(byDay: ReadonlyMap<Millis, number>, now: Millis): number {
  let streak = 0;
  let offset = byDay.has(startOfStudyDay(now)) ? 0 : -1;
  while (byDay.has(startOfStudyDay(now, offset))) {
    streak++;
    offset--;
  }
  return streak;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

const MIX_SQL = `
  SELECT
    COALESCE(SUM(suspended), 0) AS suspended,
    COALESCE(SUM(NOT suspended AND state = ${CardState.New}), 0) AS new,
    COALESCE(SUM(NOT suspended AND state IN (${CardState.Learning}, ${CardState.Relearning})), 0) AS learning,
    COALESCE(SUM(NOT suspended AND state = ${CardState.Review} AND scheduled_days < ${MATURE_DAYS}), 0) AS young,
    COALESCE(SUM(NOT suspended AND state = ${CardState.Review} AND scheduled_days >= ${MATURE_DAYS}), 0) AS mature
  FROM cards`;
