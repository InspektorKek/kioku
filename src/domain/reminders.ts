import type { Millis } from './types';

export interface ReminderTime {
  hour: number;
  minute: number;
}

/** The next moments at this local time, one per calendar day, all after `now`. */
export function upcomingTimes({ hour, minute }: ReminderTime, now: Millis, days: number): Millis[] {
  const date = new Date(now);
  // One extra day covers a time that has already passed today.
  return Array.from({ length: days + 1 }, (_, i) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + i, hour, minute).getTime(),
  )
    .filter((time) => time > now)
    .slice(0, days);
}
