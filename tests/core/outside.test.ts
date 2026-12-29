import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { createStudyRepository } from '@/data/studyRepository';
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
  });
});
