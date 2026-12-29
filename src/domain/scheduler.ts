import { createEmptyCard, fsrs, type Card, type Grade } from 'ts-fsrs';

import { RATINGS, type CardSchedule, type CardState, type Millis, type Rating } from './types';

export interface ScheduleOutcome {
  schedule: CardSchedule;
  /** Time until the card is due again, shown on the answer button. */
  interval: Millis;
}
export type SchedulePreview = Record<Rating, ScheduleOutcome>;

export interface Scheduler {
  /** Outcomes for all four ratings. Commit one of these, so the button label is what happens. */
  preview(schedule: CardSchedule, now: Millis): SchedulePreview;
}

export const DEFAULT_RETENTION = 0.9;

export function newSchedule(now: Millis): CardSchedule {
  return fromFsrs(createEmptyCard(new Date(now)));
}

export function createScheduler(desiredRetention: number = DEFAULT_RETENTION): Scheduler {
  const engine = fsrs({ request_retention: desiredRetention, enable_fuzz: true });
  return {
    preview(schedule, now) {
      const outcomes = engine.repeat(toFsrs(schedule), new Date(now));
      const entries = RATINGS.map((rating) => {
        const next = fromFsrs(outcomes[rating as Grade].card);
        return [rating, { schedule: next, interval: next.due - now }] as const;
      });
      return Object.fromEntries(entries) as SchedulePreview;
    },
  };
}

function toFsrs(schedule: CardSchedule): Card {
  return {
    state: schedule.state,
    due: new Date(schedule.due),
    stability: schedule.stability,
    difficulty: schedule.difficulty,
    scheduled_days: schedule.scheduledDays,
    learning_steps: schedule.learningSteps,
    reps: schedule.reps,
    lapses: schedule.lapses,
    last_review: schedule.lastReview === null ? undefined : new Date(schedule.lastReview),
  };
}

function fromFsrs(card: Card): CardSchedule {
  return {
    state: card.state as CardState,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    lastReview: card.last_review ? card.last_review.getTime() : null,
  };
}
