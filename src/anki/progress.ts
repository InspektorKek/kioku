import { CardState, type CardSchedule } from '@/domain/types';

/** Scheduling columns of an exported card. Dates are day numbers or epoch seconds, see `toMillis`. */
export interface ProgressRow {
  type: number;
  queue: number;
  due: number;
  ivl: number;
  factor: number;
  reps: number;
  lapses: number;
  data: string;
}

const DAY = 86_400;
const DEFAULT_EASE = 2.5;

/** What FSRS stores in Anki: stability, difficulty and the last review in epoch seconds. */
interface FsrsData {
  s?: number;
  d?: number;
  lrt?: number;
}

/**
 * Translates Anki's progress. `created` is the collection's day zero in epoch seconds.
 * Returns null for a card without usable progress, which then starts as new.
 */
export function toSchedule(row: ProgressRow, created: number): CardSchedule | null {
  if (row.type === CardState.New || row.reps === 0) return null;
  const memory = parseData(row.data);
  // A card still in its first learning steps has no memory to carry over, unless FSRS measured it.
  if (row.type === CardState.Learning && !memory.s) return null;

  // Intervals of cards in learning are negative and in seconds.
  const interval = Math.max(row.ivl, 1);
  const due = toMillis(row.due, created);
  const learning = row.type === CardState.Learning;
  return {
    // A relearning card goes back to reviews: it keeps its due date and needs no step of ours.
    state: learning ? CardState.Learning : CardState.Review,
    due,
    // At 90% retention, the default of both apps, the interval is the stability.
    stability: memory.s ?? interval,
    difficulty: memory.d ?? difficultyFromEase(row.factor),
    scheduledDays: learning ? 0 : interval,
    learningSteps: 0,
    reps: row.reps,
    lapses: row.lapses,
    lastReview: memory.lrt ? memory.lrt * 1000 : due - interval * DAY * 1000,
  };
}

/** Day numbers are far below any timestamp, which is how Anki tells them apart as well. */
const toMillis = (due: number, created: number) => (due > 1_000_000_000 ? due : created + due * DAY) * 1000;

/** Without FSRS there is only the ease factor. 250% is average (5); a lower ease is a harder card. */
function difficultyFromEase(factor: number): number {
  const ease = factor > 0 ? factor / 1000 : DEFAULT_EASE;
  return Math.min(10, Math.max(1, 5 + (DEFAULT_EASE - ease) * 4));
}

function parseData(data: string): FsrsData {
  try {
    return (JSON.parse(data || '{}') as FsrsData | null) ?? {};
  } catch {
    return {};
  }
}
