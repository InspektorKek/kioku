import type { Millis } from './types';

/** A study day starts at 04:00 local time, so a session after midnight still counts as "today". */
export const DAY_START_HOUR = 4;

export function startOfStudyDay(now: Millis, offsetDays = 0): Millis {
  const date = new Date(now);
  const beforeRollover = date.getHours() < DAY_START_HOUR;
  // Calendar arithmetic (not +24h) keeps the boundary right across daylight-saving changes.
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + offsetDays - (beforeRollover ? 1 : 0),
    DAY_START_HOUR,
  ).getTime();
}

export function endOfStudyDay(now: Millis): Millis {
  return startOfStudyDay(now, 1);
}
