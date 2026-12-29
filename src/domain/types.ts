/** Epoch milliseconds. The domain never handles `Date` objects or time zones directly. */
export type Millis = number;

export const CardState = { New: 0, Learning: 1, Review: 2, Relearning: 3 } as const;
export type CardState = (typeof CardState)[keyof typeof CardState];

export const Rating = { Again: 1, Hard: 2, Good: 3, Easy: 4 } as const;
export type Rating = (typeof Rating)[keyof typeof Rating];
export const RATINGS: readonly Rating[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

/** Everything the scheduler needs to know about one card's memory. */
export interface CardSchedule {
  state: CardState;
  due: Millis;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  lastReview: Millis | null;
}

export interface CardCounts {
  total: number;
  /** Cards that already return after days, not minutes. */
  known: number;
  new: number;
  learning: number;
  review: number;
}
