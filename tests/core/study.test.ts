import type { Database } from '@/data/database';
import { createDeckRepository, type DeckRepository } from '@/data/deckRepository';
import { createNoteRepository, type NoteRepository } from '@/data/noteRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { createStudyRepository, type StudyRepository } from '@/data/studyRepository';
import { createScheduler } from '@/domain/scheduler';
import { endOfStudyDay, startOfStudyDay } from '@/domain/studyDay';
import { CardState, Rating } from '@/domain/types';

import { createTestDatabase } from '../support/nodeDatabase';

const MINUTE = 60_000;
const DAY = 86_400_000;
const NOW = new Date(2026, 5, 15, 12).getTime();

let db: Database;
let decks: DeckRepository;
let notes: NoteRepository;
let study: StudyRepository;
let deckId: number;
beforeEach(async () => {
  db = await createTestDatabase();
  decks = createDeckRepository(db);
  notes = createNoteRepository(db);
  study = createStudyRepository(db);
  deckId = await decks.create('Words');
});

const addWords = async (...words: string[]) => {
  for (const word of words) await notes.addWord(deckId, { word, reading: '', meaning: word });
};
const answerNext = async (rating: Rating, now = NOW) => {
  const card = (await study.nextCard([deckId], now, 99))!;
  const next = createScheduler().preview(card.schedule, now)[rating].schedule;
  await study.answer({ cardId: card.id, rating, previous: card.schedule, next, answeredAt: now, duration: 5000 });
  return { card, next };
};
const root = async (now = NOW) => (await decks.tree(now))[0];

it('caps new cards by the daily limit and counts what was introduced today', async () => {
  await addWords('a', 'b', 'c');
  await decks.setNewPerDay(deckId, 2);
  expect(await root()).toMatchObject({ total: 3, new: 2 });
  await answerNext(Rating.Easy);
  expect(await root()).toMatchObject({ new: 1 });
  expect(await root(NOW + DAY)).toMatchObject({ new: 2 });
});

it('stops offering new cards once the limit is used up', async () => {
  await addWords('a');
  expect(await study.nextCard([deckId], NOW, 0)).toBeNull();
});

it('brings a failed card back within the session, early if nothing else is left', async () => {
  await addWords('a');
  const { card, next } = await answerNext(Rating.Again);
  expect(next.state).toBe(CardState.Learning);
  expect((await study.nextCard([deckId], NOW, 0))?.id).toBe(card.id);
});

it('shows due reviews before new cards', async () => {
  await addWords('known');
  const { card } = await answerNext(Rating.Easy);
  await addWords('fresh');
  expect((await study.nextCard([deckId], NOW + 60 * DAY, 9))?.id).toBe(card.id);
});

it('undoes an answer completely, and only that one', async () => {
  await addWords('a');
  const { card } = await answerNext(Rating.Good);
  expect(await study.undo(card.id, NOW + 1)).toBe(false);
  expect(await study.undo(card.id, NOW)).toBe(true);
  expect((await study.card(card.id))!.schedule).toEqual(card.schedule);
  expect(await root()).toMatchObject({ new: 1, learning: 0 });
  expect(await study.undo(card.id, NOW)).toBe(false);
});

it('does not offer suspended cards', async () => {
  await addWords('a');
  const card = (await study.nextCard([deckId], NOW, 9))!;
  await study.setSuspended(card.id, true);
  expect(await study.nextCard([deckId], NOW, 9)).toBeNull();
  expect(await root()).toMatchObject({ total: 1, new: 0 });
});

it('gives longer intervals to better answers', async () => {
  await addWords('a');
  const card = (await study.nextCard([deckId], NOW, 9))!;
  const preview = createScheduler().preview(card.schedule, NOW);
  const intervals = [1, 2, 3, 4].map((rating) => preview[rating as Rating].interval);
  expect(intervals).toEqual([...intervals].sort((a, b) => a - b));
  expect(preview[Rating.Easy].interval).toBeGreaterThan(DAY / 2);
});

it('renames a deck with its subdecks and refuses a name in use', async () => {
  await decks.create('Words::100%_sure');
  await decks.create('Words2');
  await decks.rename(deckId, 'Vocabulary');
  const tree = await decks.tree(NOW);
  expect(tree.map((deck) => deck.name)).toEqual(['Vocabulary', 'Words2']);
  expect(tree[0].children[0].name).toBe('Vocabulary::100%_sure');
  await expect(decks.rename(deckId, 'Words2')).rejects.toThrow('already exists');
});

it('renames and deletes subdecks when the name has an emoji', async () => {
  const id = await decks.create('🇯🇵 Japanese');
  await decks.create('🇯🇵 Japanese::Verbs');
  await decks.rename(id, '𠮷 Kanji');
  expect((await decks.tree(NOW)).map((deck) => [deck.name, deck.children[0]?.name])).toEqual([
    ['Words', undefined],
    ['𠮷 Kanji', '𠮷 Kanji::Verbs'],
  ]);
  await decks.remove(id);
  expect((await decks.tree(NOW)).map((deck) => deck.name)).toEqual(['Words']);
});

it('keeps the daily limit when a deck moves under a new parent', async () => {
  await addWords('a', 'b', 'c');
  await decks.rename(deckId, 'Japanese::Words');
  const [parent] = await decks.tree(NOW);
  expect(parent).toMatchObject({ name: 'Japanese', total: 3 });
  await decks.setNewPerDay(deckId, 1);
  await answerNext(Rating.Easy);
  expect(await root()).toMatchObject({ new: 0 });
});

it('refuses a name with an empty part', async () => {
  await expect(decks.create('Words::')).rejects.toThrow('Enter a name');
  await expect(decks.rename(deckId, ' ')).rejects.toThrow('Enter a name');
});

it('deletes a deck with its cards but not its neighbours', async () => {
  await addWords('a');
  await decks.create('Words::Sub');
  await decks.create('Words2');
  await decks.remove(deckId);
  expect((await decks.tree(NOW)).map((deck) => deck.name)).toEqual(['Words2']);
  expect(await notes.search([deckId], '', 10)).toEqual([]);
});

it('finds cards by word or meaning, treating % literally', async () => {
  await notes.addWord(deckId, { word: '犬', reading: 'いぬ', meaning: 'Dog' });
  await notes.addWord(deckId, { word: '猫', reading: 'ねこ', meaning: 'cat' });
  expect((await notes.search([deckId], 'dog', 10)).map((card) => card.title)).toEqual(['犬']);
  expect((await notes.search([deckId], '猫', 10)).map((card) => card.subtitle)).toEqual(['cat']);
  expect(await notes.search([deckId], '%', 10)).toEqual([]);
  await notes.addWord(deckId, { word: '犬小屋', reading: 'いぬごや', meaning: 'Собачья будка' });
  expect((await notes.search([deckId], 'собачья', 10)).map((card) => card.title)).toEqual(['犬小屋']);
  expect((await notes.search([deckId], 'ねこ', 10)).map((card) => card.title)).toEqual(['猫']);
});

it('reports statistics', async () => {
  await addWords('a', 'b');
  await answerNext(Rating.Easy, NOW - DAY);
  await answerNext(Rating.Good, NOW);
  const stats = await createStatsRepository(db).overview(NOW);
  expect(stats).toMatchObject({ today: { reviews: 1, duration: 5000 }, streak: 2, retention: null, averageAnswer: 5000 });
  expect(stats.history.slice(-2)).toEqual([1, 1]);
  expect(stats.forecast[0]).toBeGreaterThanOrEqual(1);
  expect(stats.cards).toMatchObject({ learning: 1, new: 0 });
});

it('runs transactions one at a time and rolls back failures', async () => {
  const log: string[] = [];
  const slow = db.transaction(async (tx) => {
    log.push('first:start');
    await tx.run("INSERT INTO settings VALUES ('x', '1')");
    await new Promise((resolve) => setTimeout(resolve, 10));
    log.push('first:end');
    throw new Error('boom');
  });
  const next = db.transaction(async () => void log.push('second'));
  await expect(slow).rejects.toThrow('boom');
  await next;
  expect(log).toEqual(['first:start', 'first:end', 'second']);
  expect(await db.all('SELECT * FROM settings')).toEqual([]);
});

it('starts the study day at 4 am', () => {
  const at = (day: number, hour: number) => new Date(2026, 5, day, hour).getTime();
  expect(startOfStudyDay(at(15, 3))).toBe(at(14, 4));
  expect(startOfStudyDay(at(15, 4))).toBe(at(15, 4));
  expect(at(15, 4) + MINUTE).toBeGreaterThan(startOfStudyDay(at(15, 5)));
});

it('puts a card off until the next study day and brings it back when asked', async () => {
  await addWords('a', 'b');
  const { card } = await answerNext(Rating.Again);
  await study.bury(card.id, endOfStudyDay(NOW));
  expect(await root()).toMatchObject({ total: 2, new: 1, learning: 0 });
  expect((await study.nextCard([deckId], NOW, 9))?.id).not.toBe(card.id);
  expect((await createStatsRepository(db).overview(NOW)).forecast.slice(0, 2)).toEqual([0, 1]);
  expect((await study.nextCard([deckId], endOfStudyDay(NOW), 9))?.id).toBe(card.id);
  await study.bury(card.id, 0);
  expect(await root()).toMatchObject({ learning: 1 });
});

it('lists flagged cards, and those forgotten twice lately, for practice', async () => {
  await addWords('a', 'b', 'c');
  const { card } = await answerNext(Rating.Again, NOW - 40 * DAY);
  await answerNext(Rating.Again, NOW - DAY);
  expect(await study.practice([deckId], 'difficult', NOW)).toEqual([]);
  await answerNext(Rating.Again, NOW);
  expect(await study.practice([deckId], 'difficult', NOW)).toEqual([card.id]);
  expect(await study.practice([deckId], 'flagged', NOW)).toEqual([]);
  await study.setFlagged(card.id, true);
  expect(await study.practice([deckId], 'flagged', NOW)).toEqual([card.id]);
  expect((await study.card(card.id))!.flagged).toBe(true);
  await study.setSuspended(card.id, true);
  expect(await study.practice([deckId], 'difficult', NOW)).toEqual([]);
  expect(await study.practice([deckId], 'flagged', NOW)).toEqual([]);
});
