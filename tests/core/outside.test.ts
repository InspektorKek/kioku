import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { buildDeckTree, deckToContinue } from '@/domain/deckTree';
import { createScheduler } from '@/domain/scheduler';
import { sortSharedText } from '@/domain/sharedText';
import { startOfStudyDay } from '@/domain/studyDay';
import { Rating } from '@/domain/types';
import { createWidgetFeed, type WidgetDay } from '@/services/widget';

import { createTestDatabase } from '../support/nodeDatabase';

const NOON = new Date(2026, 5, 15, 12).getTime();

it.each([
  ['食べる', { word: '食べる', sentence: '' }],
  ['「食べる」\n', { word: '食べる', sentence: '' }],
  ['毎日パンを食べる。', { word: '', sentence: '毎日パンを食べる。' }],
  ['I eat bread', { word: '', sentence: 'I eat bread' }],
])('sorts the shared text %j', (text, expected) => {
  expect(sortSharedText(text)).toEqual(expected);
});

it('goes on with the deck studied last while it has cards, then with the fullest one', () => {
  const row = (id: number, name: string, review: number) =>
    ({ id, name, review, new: 0, learning: 0, total: 9, known: 0, newPerDay: 5, course: null, locked: 0, source: null, sourceVersion: null });
  const next = (last: number | null, verbs: number) =>
    deckToContinue(buildDeckTree([row(1, 'A', 3), row(2, 'B', 0), row(3, 'B::Verbs', verbs), row(4, 'C', 0)], new Map()), last)?.id;
  expect(next(3, 1)).toBe(2);
  expect(next(3, 0)).toBe(1);
  expect(next(null, 5)).toBe(2);
  expect(deckToContinue([], null)).toBeUndefined();
});

describe('widget', () => {
  let db: Database;
  beforeEach(async () => {
    db = await createTestDatabase();
  });
  const days = async () => {
    let shown: readonly WidgetDay[] = [];
    await createWidgetFeed({
      decks: createDeckRepository(db),
      stats: createStatsRepository(db),
      show: (next) => {
        shown = next;
      },
    }).sync(NOON);
    return shown;
  };

  it('knows the coming days without the app', async () => {
    const deckId = await createDeckRepository(db).create('Words');
    const word = { word: '犬', reading: '', meaning: 'dog', sentence: '' };
    await createNoteRepository(db).addWord(deckId, word);
    const study = createStudyRepository(db);
    const card = (await study.nextCard([deckId], NOON, 1))!;
    const next = { ...createScheduler().preview(card.schedule, NOON)[Rating.Easy].schedule, due: startOfStudyDay(NOON, 3), scheduledDays: 3 };
    await study.answer({ cardId: card.id, rating: Rating.Easy, previous: card.schedule, next, answeredAt: NOON, duration: 1 });

    const shown = await days();
    expect(shown[0].from).toBe(NOON);
    expect(shown.map((day) => day.due)).toEqual([0, 0, 0, 1, 1, 1, 1]);
    expect(shown.map((day) => day.streak)).toEqual([1, 1, 0, 0, 0, 0, 0]);
    expect(shown.map((day) => day.studied)).toEqual([true, false, false, false, false, false, false]);
    expect(shown[0].week).toEqual([false, false, false, false, false, false, true]);
    expect(shown[2].week).toEqual([false, false, false, false, true, false, false]);
  });
});
