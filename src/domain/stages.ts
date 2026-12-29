import { CardState, type CardSchedule } from './types';

/** How well a card of a course is known, by the time until it returns. The names are those that learners know from WaniKani. */
export const STAGES = [
  { name: 'Apprentice', fromDays: 0 },
  { name: 'Guru', fromDays: 7 },
  { name: 'Master', fromDays: 30 },
  { name: 'Enlightened', fromDays: 120 },
  { name: 'Burned', fromDays: 365 },
] as const;
export type StageName = (typeof STAGES)[number]['name'];
export type StageCounts = Record<StageName, number>;

/** Null before the lesson. A forgotten card starts again as an apprentice. */
export function stageOf({ state, scheduledDays }: Pick<CardSchedule, 'state' | 'scheduledDays'>): StageName | null {
  if (state === CardState.New) return null;
  if (state !== CardState.Review) return STAGES[0].name;
  return STAGES.findLast(({ fromDays }) => scheduledDays >= fromDays)!.name;
}

/** What an answer did to the stage: `Guru`, or `Apprentice → Guru` when it moved. */
export function stageChange(before: StageName | null, after: StageName | null): string {
  return before === null || before === after ? (after ?? '') : `${before} → ${after}`;
}
