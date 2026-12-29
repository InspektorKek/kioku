import { createMutex } from '@/data/database';
import type { DeckRepository } from '@/data/deckRepository';
import type { SettingsRepository } from '@/data/settingsRepository';
import type { StatsRepository } from '@/data/statsRepository';
import { dueToday, sumCounts } from '@/domain/deckTree';
import { formatDuration, pluralize } from '@/domain/format';
import { upcomingTimes } from '@/domain/reminders';
import type { Millis } from '@/domain/types';

export interface Reminder {
  at: Millis;
  title: string;
  body: string;
  badge: number;
}

export interface Notifier {
  /** Asks the user once; later calls return the answer given then. */
  requestPermission(): Promise<boolean>;
  /** Replaces everything scheduled before. */
  replaceAll(reminders: readonly Reminder[]): Promise<void>;
  setBadge(count: number): Promise<void>;
}

/** After two weeks without opening the app the reminders stop by themselves. */
const DAYS_AHEAD = 14;

interface Dependencies {
  decks: Pick<DeckRepository, 'tree'>;
  settings: Pick<SettingsRepository, 'load'>;
  stats: Pick<StatsRepository, 'overview'>;
  notifier: Notifier;
}

export function createReminders({ decks, settings, stats, notifier }: Dependencies) {
  const exclusive = createMutex();
  const dueAt = async (time: Millis) => dueToday(sumCounts(await decks.tree(time)));

  return {
    requestPermission: () => notifier.requestPermission(),
    /** A local notification has a fixed text, so call this whenever the number of cards may have changed. */
    sync: (now: Millis) =>
      exclusive(async () => {
        const { reminderEnabled, reminderTime } = await settings.load();
        if (!reminderEnabled) {
          await notifier.replaceAll([]);
          await notifier.setBadge(0);
          return;
        }
        const { averageAnswer } = await stats.overview(now);
        const reminders: Reminder[] = [];
        for (const at of upcomingTimes(reminderTime, now, DAYS_AHEAD)) {
          const due = await dueAt(at);
          // Nothing to do means nothing to say.
          if (due === 0) continue;
          reminders.push({
            at,
            title: `${pluralize(due, 'card')} to study`,
            body: `About ${formatDuration(due * averageAnswer)}. A short session keeps them in memory.`,
            badge: due,
          });
        }
        await notifier.replaceAll(reminders);
        await notifier.setBadge(await dueAt(now));
      }),
  };
}
