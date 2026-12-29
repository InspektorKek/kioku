import { createMutex } from '@/data/database';
import type { DeckRepository } from '@/data/deckRepository';
import { HISTORY_DAYS, type StatsRepository } from '@/data/statsRepository';
import { dueToday, sumCounts } from '@/domain/deckTree';
import { formatDuration } from '@/domain/format';
import { startOfStudyDay } from '@/domain/studyDay';
import type { Millis } from '@/domain/types';

/** Read by targets/due-widget/DueWidget.swift. */
export interface WidgetDay {
  from: Millis;
  due: number;
  /** How long the cards that are due will take. */
  time: string;
  streak: number;
  /** Reviews were made on this day, so the streak is safe until the next one. */
  studied: boolean;
  /** Which of the last seven days had reviews, this day last. */
  week: boolean[];
}

/** The widget cannot read the database, so it gets its content for the next days in advance. */
const DAYS_AHEAD = 7;
const WEEK = 7;

interface Dependencies {
  decks: Pick<DeckRepository, 'tree'>;
  stats: Pick<StatsRepository, 'overview'>;
  show: (days: readonly WidgetDay[]) => void;
}

export function createWidgetFeed({ decks, stats, show }: Dependencies) {
  const exclusive = createMutex();
  return {
    sync: (now: Millis) =>
      exclusive(async () => {
        const { today, streak, history, averageAnswer } = await stats.overview(now);
        const wasStudied = (offset: number) => offset <= 0 && history[HISTORY_DAYS - 1 + offset] > 0;
        const days: WidgetDay[] = [];
        for (let day = 0; day < DAYS_AHEAD; day++) {
          const from = day === 0 ? now : startOfStudyDay(now, day);
          // Without the app nobody studies: the streak ends after the first day without reviews.
          const kept = day === 0 || (day === 1 && today.reviews > 0);
          const due = dueToday(sumCounts(await decks.tree(from)));
          days.push({
            from,
            due,
            time: formatDuration(due * averageAnswer),
            streak: kept ? streak : 0,
            studied: wasStudied(day),
            week: Array.from({ length: WEEK }, (_, i) => wasStudied(day - WEEK + 1 + i)),
          });
        }
        show(days);
      }),
  };
}
