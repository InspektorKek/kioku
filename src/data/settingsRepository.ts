import type { ReminderTime } from '@/domain/reminders';
import { DEFAULT_RETENTION } from '@/domain/scheduler';

import type { Database } from './database';

export interface Settings {
  desiredRetention: number;
  autoplayAudio: boolean;
  /** Pronounce cards that have no audio of their own. */
  speakWords: boolean;
  typeAnswers: boolean;
  /** Ask for the reading in kana where a card has one, not for its meaning. */
  typeReadings: boolean;
  /** Cards that you have seen before ask to write their signs, where the signs are known. */
  writeSigns: boolean;
  reminderEnabled: boolean;
  reminderTime: ReminderTime;
}

export interface SettingsRepository {
  load(): Promise<Settings>;
  save(change: Partial<Settings>): Promise<void>;
}

const DEFAULTS: Settings = {
  desiredRetention: DEFAULT_RETENTION,
  autoplayAudio: true,
  speakWords: true,
  typeAnswers: false,
  typeReadings: false,
  writeSigns: false,
  reminderEnabled: false,
  reminderTime: { hour: 19, minute: 0 },
};

export function createSettingsRepository(db: Database): SettingsRepository {
  return {
    async load() {
      const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
      const saved = Object.fromEntries(rows.map(({ key, value }) => [key, JSON.parse(value)]));
      return { ...DEFAULTS, ...saved };
    },
    save: (change) =>
      db.transaction(async (tx) => {
        for (const [key, value] of Object.entries(change)) {
          await tx.run(
            'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
            [key, JSON.stringify(value)],
          );
        }
      }),
  };
}
