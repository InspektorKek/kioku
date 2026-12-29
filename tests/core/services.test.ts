import { assertBackup, restoreBackup } from '@/data/backup';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createSettingsRepository } from '@/data/settingsRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { upcomingTimes } from '@/domain/reminders';
import { createScheduler } from '@/domain/scheduler';
import { Rating } from '@/domain/types';
import { createReminders, type Reminder } from '@/services/reminders';

import { createTestDatabase } from '../support/nodeDatabase';

const NOON = new Date(2026, 5, 15, 12).getTime();
const at = (day: number, hour: number) => new Date(2026, 5, day, hour).getTime();

let db: Database;
beforeEach(async () => {
  db = await createTestDatabase();
});

async function addWords(count: number) {
  const id = await createDeckRepository(db).create('Words');
  for (let i = 0; i < count; i++) await createNoteRepository(db).addWord(id, { word: `w${i}`, reading: '', meaning: `m${i}` });
  return id;
}
async function answer(deckId: number, rating: Rating, now: number) {
  const study = createStudyRepository(db);
  const card = (await study.nextCard([deckId], now, 99))!;
  const next = createScheduler().preview(card.schedule, now)[rating].schedule;
  await study.answer({ cardId: card.id, rating, previous: card.schedule, next, answeredAt: now, duration: 5000 });
}

describe('reminders', () => {
  function create() {
    const state = { reminders: [] as readonly Reminder[], badge: -1 };
    const settings = createSettingsRepository(db);
    const reminders = createReminders({
      decks: createDeckRepository(db),
      stats: createStatsRepository(db),
      settings,
      notifier: {
        requestPermission: async () => true,
        replaceAll: async (next) => void (state.reminders = next),
        setBadge: async (count) => void (state.badge = count),
      },
    });
    return { state, settings, reminders };
  }

  it('come at the chosen time with the number of cards', async () => {
    await addWords(3);
    const { state, settings, reminders } = create();
    await settings.save({ reminderEnabled: true, reminderTime: { hour: 19, minute: 0 } });
    await reminders.sync(NOON);
    expect(state.reminders).toHaveLength(14);
    expect(state.reminders[0]).toMatchObject({ at: at(15, 19), title: '3 cards to study', badge: 3 });
    expect(state.badge).toBe(3);
  });

  it('skip a day without cards', async () => {
    const deckId = await addWords(1);
    const { state, settings, reminders } = create();
    await settings.save({ reminderEnabled: true, reminderTime: { hour: 19, minute: 0 } });
    await answer(deckId, Rating.Easy, NOON);
    await reminders.sync(NOON);
    expect(state.badge).toBe(0);
    expect(state.reminders.length).toBeGreaterThan(0);
    expect(state.reminders[0].at).toBeGreaterThan(at(17, 0));
  });

  it('are removed together with the badge when switched off', async () => {
    await addWords(1);
    const { state, reminders } = create();
    await reminders.sync(NOON);
    expect(state).toEqual({ reminders: [], badge: 0 });
  });

  it('start tomorrow when the time has passed today', () => {
    expect(upcomingTimes({ hour: 9, minute: 0 }, NOON, 2)).toEqual([at(16, 9), at(17, 9)]);
    expect(upcomingTimes({ hour: 19, minute: 0 }, NOON, 2)).toEqual([at(15, 19), at(16, 19)]);
  });
});

describe('backup', () => {
  /** Without the times that a restore sets on purpose. */
  const dump = async (source: Database) =>
    Promise.all(
      ['decks', 'notetypes', 'notes', 'cards', 'reviews', 'settings'].map(async (table) =>
        (await source.all<Record<string, unknown>>(`SELECT * FROM ${table}`)).map(({ written, changed, added, flag_changed, bury_changed, ...row }) => row),
      ),
    );

  it('brings everything back and replaces what was there', async () => {
    const deckId = await addWords(3);
    await answer(deckId, Rating.Good, NOON);
    await createSettingsRepository(db).save({ desiredRetention: 0.85 });
    const target = await createTestDatabase();
    await createDeckRepository(target).create('Old');
    await restoreBackup(db, target, NOON);
    expect(await dump(target)).toEqual(await dump(db));
  });

  it('refuses other files and newer versions, and changes nothing', async () => {
    await addWords(1);
    const before = await dump(db);
    const other = await createTestDatabase();
    await other.transaction((tx) => tx.exec('DROP TABLE reviews'));
    await expect(restoreBackup(other, db, NOON)).rejects.toThrow('not a Kioku backup');
    const newer = await createTestDatabase();
    await newer.transaction((tx) => tx.exec('PRAGMA user_version = 99'));
    await expect(assertBackup(newer)).rejects.toThrow('newer version');
    expect(await dump(db)).toEqual(before);
  });
});
