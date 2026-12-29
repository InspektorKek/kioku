import { createMutex } from '@/data/database';
import type { DeckRepository } from '@/data/deckRepository';
import type { StatsRepository } from '@/data/statsRepository';
import { dueToday, sumCounts } from '@/domain/deckTree';
import { startOfStudyDay } from '@/domain/studyDay';
import type { Millis } from '@/domain/types';

export interface WidgetDay {
  from: Millis;
  due: number;
  streak: number;
}

/** The widget cannot read the database, so it gets its content for the next days in advance. */
const DAYS_AHEAD = 7;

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
        const { today, streak } = await stats.overview(now);
        const days: WidgetDay[] = [];
        for (let day = 0; day < DAYS_AHEAD; day++) {
          const from = day === 0 ? now : startOfStudyDay(now, day);
          // Without the app nobody studies: the streak ends after the first day without reviews.
          const kept = day === 0 || (day === 1 && today.reviews > 0);
          days.push({ from, due: dueToday(sumCounts(await decks.tree(from))), streak: kept ? streak : 0 });
        }
        show(days);
      }),
  };
}
