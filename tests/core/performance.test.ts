import { CardState } from '@/domain/types';
import type { AnkiCollection } from '@/anki/collection';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { createStudyRepository } from '@/data/studyRepository';

import { createTestDatabase } from '../support/nodeDatabase';

/** KIOKU_PERF=1 npx jest performance. A heavy user: 30 000 cards and 200 000 reviews. */
const CARDS = 30_000;
const REVIEWS = 200_000;
const NOW = new Date(2026, 5, 15, 12).getTime();
const DAY = 86_400_000;

const maybe = process.env.KIOKU_PERF ? it : it.skip;

maybe('stays fast with a large collection', async () => {
  const db: Database = await createTestDatabase();
  const times: Record<string, number> = {};
  const measure = async <T>(name: string, task: () => Promise<T>): Promise<T> => {
    const started = performance.now();
    const result = await task();
    times[name] = Math.round(performance.now() - started);
    return result;
  };
  const collection: AnkiCollection = {
    notetypes: [{ id: 5, name: 'V', isCloze: false, css: '', fields: ['A', 'B'], templates: [{ ord: 0, name: 'c', front: '{{A}}', back: '{{B}}' }] }],
    decks: Array.from({ length: 60 }, (_, i) => ({ id: i + 1, name: `Big::Part ${i}` })),
    notes: Array.from({ length: CARDS }, (_, i) => ({ id: i + 1, guid: `g${i}`, notetypeId: 5, fields: [`言葉${i}`, `<b>meaning</b> ${i}`] })),
    cards: Array.from({ length: CARDS }, (_, i) => ({
      noteId: i + 1, deckId: (i % 60) + 1, ord: 0, position: i, suspended: false,
      schedule: i % 3 === 0 ? null : {
        state: CardState.Review, due: NOW + ((i % 200) - 5) * DAY, stability: 20, difficulty: 5,
        scheduledDays: 20, learningSteps: 0, reps: 5, lapses: 0, lastReview: NOW - 20 * DAY,
      },
    })),
    reviews: [],
  };
  await measure('import', () => createNoteRepository(db).importCollection(collection, { mediaKey: null, keepProgress: true }, () => {}));
  await db.transaction((tx) => tx.exec(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${REVIEWS})
     INSERT INTO reviews (card_id, rating, reviewed_at, duration, previous_state, previous)
     SELECT 1 + i % ${CARDS}, 1 + i % 4, ${NOW} - (${REVIEWS} - i) * 300000, 5000, 2, '{}' FROM n`));
  const decks = createDeckRepository(db);
  const [root] = await measure('tree', () => decks.tree(NOW));
  await measure('stats', () => createStatsRepository(db).overview(NOW));
  await measure('nextCard', () => createStudyRepository(db).nextCard(root.scopeIds, NOW, 10));
  await measure('search', () => createNoteRepository(db).search(root.scopeIds, 'meaning 29999', 200));
  await measure('reminders: 14 trees', async () => { for (let i = 0; i < 14; i++) await decks.tree(NOW + i * DAY); });
  console.log(times);
}, 60_000);
