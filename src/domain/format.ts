import type { CardCounts, Millis } from './types';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact interval for answer buttons: `<1m`, `10m`, `3h`, `5d`, `2.5mo`, `1.2y`. */
export function formatInterval(interval: Millis): string {
  if (interval < MINUTE) return '<1m';
  if (interval < HOUR) return `${Math.round(interval / MINUTE)}m`;
  if (interval < DAY) return `${Math.round(interval / HOUR)}h`;
  const days = interval / DAY;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${trimZero(days / 30.4)}mo`;
  return `${trimZero(days / 365)}y`;
}

export function formatDuration(duration: Millis): string {
  const minutes = Math.round(duration / MINUTE);
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${Math.floor(minutes / 60)} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
}

export function formatKnown({ known, total }: CardCounts): string {
  return total === 0 ? 'No cards' : `${known.toLocaleString('en')} of ${total.toLocaleString('en')} known`;
}

export function pluralize(count: number, noun: string): string {
  return `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`;
}

function trimZero(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '');
}
