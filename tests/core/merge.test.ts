import { readCollection, type AnkiCollection } from '@/anki/collection';
import { kanaCourse } from '@/courses/kana';
import { restoreBackup } from '@/data/backup';
import { createCourseRepository } from '@/data/courseRepository';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { contentMark, mergeSnapshot } from '@/data/merge';
import { createNoteRepository } from '@/data/noteRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { createScheduler } from '@/domain/scheduler';
import { CardState, Rating } from '@/domain/types';

import { createTestDatabase } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
let phone: Database;
let tablet: Database;
beforeEach(async () => {
  [phone, tablet] = [await createTestDatabase(), await createTestDatabase()];
  jest.useFakeTimers({ now: NOW });
});
afterEach(() => jest.useRealTimers());

const wait = (minutes: number) => jest.setSystemTime(Date.now() + minutes * 60_000);
const addWord = async (db: Database, word: string, deck = 'Words') =>
  createNoteRepository(db).addWord(await createDeckRepository(db).ensure(deck), { word, reading: '', meaning: `${word}!` });
const both = async () => {
  await mergeSnapshot(phone, tablet);
  await mergeSnapshot(tablet, phone);
};
async function answer(db: Database, rating: Rating) {
  const [root] = await createDeckRepository(db).tree(Date.now());
  const study = createStudyRepository(db);
  const card = (await study.nextCard(root.scopeIds, Date.now(), 1))!;
  const next = createScheduler().preview(card.schedule, Date.now())[rating].schedule;
  await study.answer({ cardId: card.id, rating, previous: card.schedule, next, answeredAt: Date.now(), duration: 5 });
}
/** What the user can see, without the ids of one device. */
const content = async (db: Database) => ({
  cards: await db.all(
    `SELECT d.name, n.title, n.subtitle, c.ord, c.state, c.due, c.reps, c.suspended, d.locked FROM cards c
     JOIN notes n ON n.id = c.note_id JOIN decks d ON d.id = c.deck_id ORDER BY d.name, n.title, c.ord`,
  ),
  reviews: await db.all('SELECT n.title, r.rating, r.reviewed_at FROM reviews r JOIN cards c ON c.id = r.card_id JOIN notes n ON n.id = c.note_id ORDER BY r.reviewed_at'),
});
const words = async (db: Database) => (await content(db)).cards.map((card) => (card as { title: string }).title);

it('brings words and answers of both devices together', async () => {
  await addWord(phone, 'inu');
  await both();
  await answer(phone, Rating.Good);
  await addWord(tablet, 'neko', 'Animals::Pets');
  await both();
  const result = await content(phone);
  expect(result).toEqual(await content(tablet));
  expect(result.cards).toMatchObject([{ name: 'Animals::Pets', title: 'neko' }, { title: 'inu', reps: 1 }]);
  expect(result.reviews).toHaveLength(1);
  // Again changes nothing.
  const mark = await contentMark(phone);
  await both();
  expect(await content(phone)).toEqual(result);
  expect(await contentMark(phone)).toBe(mark);
});

it('keeps the later answer of the same card and both reviews', async () => {
  await addWord(phone, 'inu');
  await both();
  await answer(phone, Rating.Easy);
  wait(5);
  await answer(tablet, Rating.Again);
  await both();
  const result = await content(phone);
  expect(result).toEqual(await content(tablet));
  expect(result.cards).toMatchObject([{ state: CardState.Learning }]);
  expect(result.reviews).toMatchObject([{ rating: Rating.Easy }, { rating: Rating.Again }]);
});

it('deletes a deck everywhere, and an import brings it back', async () => {
  await addWord(phone, 'inu');
  await addWord(phone, 'neko', 'Animals');
  await both();
  wait(1);
  const decks = createDeckRepository(phone);
  await decks.remove((await decks.tree(Date.now())).find((deck) => deck.name === 'Animals')!.id);
  await both();
  expect([await words(phone), await words(tablet)]).toEqual([['inu'], ['inu']]);
  expect((await createDeckRepository(tablet).tree(Date.now())).map((deck) => deck.name)).toEqual(['Words']);

  const install = (db: Database) => createCourseRepository(db).install('kana', kanaCourse().collection);
  const id = await install(phone);
  await both();
  wait(1);
  await decks.remove(id);
  await both();
  expect(await words(tablet)).toEqual(['inu']);
  wait(1);
  await install(tablet);
  await both();
  expect(await words(phone)).toHaveLength(200);
});

it('opens a level of a course that is open on the other device', async () => {
  await createCourseRepository(phone).install('kana', kanaCourse().collection);
  await both();
  for (let i = 0; i < 9; i++) await answer(phone, Rating.Easy);
  await both();
  const [kana] = await createDeckRepository(tablet).tree(Date.now());
  expect([kana.course, kana.known, ...kana.children.slice(0, 3).map((level) => level.locked)]).toEqual(['kana', 9, 0, 0, 1]);
});

it('keeps images when the other device imported the deck without them', async () => {
  await addWord(phone, 'inu');
  // From a deck: an own word without a photo has lost it on purpose.
  await phone.transaction((tx) => tx.exec("INSERT INTO notetypes SELECT 77, name, is_cloze, css, fields, templates FROM notetypes; UPDATE notes SET notetype_id = 77, media_key = 'k1'"));
  await both();
  await tablet.transaction((tx) => tx.run('UPDATE notes SET media_key = NULL, written = written + 1'));
  expect(await mergeSnapshot(tablet, phone)).toEqual([]);
  await both();
  for (const db of [phone, tablet]) expect(await db.all('SELECT media_key FROM notes')).toEqual([{ media_key: 'k1' }]);
});

it('keeps the newer fields of a note type when an old note arrives', async () => {
  const deck = (fields: string[], guids: string[]): AnkiCollection => ({
    notetypes: [{ id: 9, name: 'T', isCloze: false, css: '', fields, templates: [{ ord: 0, name: 'c', front: '{{F}}', back: '' }] }],
    decks: [{ id: 1, name: 'D' }],
    notes: guids.map((guid, i) => ({ id: i, guid, notetypeId: 9, fields: fields.map((field) => guid + field) })),
    cards: guids.map((_, i) => ({ noteId: i, deckId: 1, ord: 0, position: i, suspended: false, schedule: null })),
    reviews: [],
  });
  const put = (db: Database, collection: AnkiCollection) =>
    createNoteRepository(db).importCollection(collection, { mediaKey: null, keepProgress: true }, () => {});
  await put(tablet, deck(['F', 'G'], ['a', 'b']));
  wait(1);
  await put(phone, deck(['New', 'F', 'G'], ['a']));
  await both();
  await both();
  for (const db of [phone, tablet]) expect(await db.all('SELECT fields FROM notetypes WHERE id = 9')).toEqual([{ fields: '["New","F","G"]' }]);
});

it('does not undo progress that was just imported from Anki', async () => {
  const schedule = { state: CardState.Review, due: NOW, stability: 9, difficulty: 5, scheduledDays: 9, learningSteps: 0, reps: 12, lapses: 0, lastReview: 1000 };
  const deck = (progress: typeof schedule | null): AnkiCollection => ({
    notetypes: [{ id: 9, name: 'T', isCloze: false, css: '', fields: ['F'], templates: [{ ord: 0, name: 'c', front: '{{F}}', back: '' }] }],
    decks: [{ id: 1, name: 'D' }],
    notes: [{ id: 1, guid: 'a', notetypeId: 9, fields: ['a'] }],
    cards: [{ noteId: 1, deckId: 1, ord: 0, position: 0, suspended: false, schedule: progress }],
    reviews: [],
  });
  const put = (progress: typeof schedule | null) =>
    createNoteRepository(phone).importCollection(deck(progress), { mediaKey: null, keepProgress: true }, () => {});
  await put(null);
  const { id } = (await phone.first<{ id: number }>('SELECT id FROM cards'))!;
  await createStudyRepository(phone).setSuspended(id, true);
  await createStudyRepository(phone).setSuspended(id, false);
  await both();
  await put(schedule);
  await both();
  expect((await content(tablet)).cards).toMatchObject([{ reps: 12 }]);
  expect((await content(phone)).cards).toMatchObject([{ reps: 12 }]);
});

it('deletes one of two cards of a note, and starts over after a new import', async () => {
  const collection: AnkiCollection = {
    notetypes: [{ id: 9, name: 'T', isCloze: false, css: '', fields: ['F'], templates: [0, 1].map((ord) => ({ ord, name: 'c', front: '{{F}}', back: '' })) }],
    decks: [{ id: 1, name: 'Read' }, { id: 2, name: 'Listen' }],
    notes: [{ id: 1, guid: 'a', notetypeId: 9, fields: ['a'] }],
    cards: [0, 1].map((ord) => ({ noteId: 1, deckId: ord + 1, ord, position: ord, suspended: false, schedule: null })),
    reviews: [],
  };
  const put = () => createNoteRepository(phone).importCollection(collection, { mediaKey: null, keepProgress: true }, () => {});
  const decks = createDeckRepository(phone);
  const remove = async (name: string) => decks.remove((await decks.tree(Date.now())).find((deck) => deck.name === name)!.id);
  await put();
  await answer(phone, Rating.Good);
  await both();
  wait(1);
  await remove('Listen');
  await both();
  for (const db of [phone, tablet]) expect((await content(db)).cards).toMatchObject([{ name: 'Read', ord: 0 }]);
  await remove('Read');
  wait(1);
  await put();
  await both();
  for (const db of [phone, tablet]) expect((await content(db)).cards).toMatchObject([{ name: 'Listen', reps: 0 }, { name: 'Read', reps: 0 }]);
});

it('lets newer progress win over an old backup on a new phone', async () => {
  await addWord(phone, 'inu');
  const backup = await createTestDatabase();
  await restoreBackup(phone, backup, null);
  await answer(phone, Rating.Good);
  await restoreBackup(backup, tablet, null);
  await both();
  for (const db of [phone, tablet]) expect((await content(db)).cards).toMatchObject([{ reps: 1 }]);
});

it('keeps a restored backup against older news from elsewhere', async () => {
  const backup = await createTestDatabase();
  await addWord(phone, 'inu');
  await restoreBackup(phone, backup, Date.now());
  await both();
  wait(1);
  const decks = createDeckRepository(phone);
  await decks.remove((await decks.tree(Date.now()))[0].id);
  await both();
  wait(1);
  await restoreBackup(backup, phone, Date.now());
  await both();
  expect([await words(phone), await words(tablet)]).toEqual([['inu'], ['inu']]);
});

it('reads the review history of an Anki deck', async () => {
  const rows: Record<string, unknown[]> = {
    sqlite_master: [{ name: 'revlog' }],
    'models, decks': [{ models: '{"1":{"id":1,"name":"M","type":0,"css":"","flds":[{"name":"F","ord":0}],"tmpls":[{"name":"T","ord":0,"qfmt":"{{F}}","afmt":""}]}}', decks: '{"1":{"id":1,"name":"D"}}' }],
    'flds, tags FROM notes': [{ id: 5, guid: 'g', mid: 1, flds: 'inu', tags: '' }],
    'FROM cards ORDER': [{ noteId: 5, deckId: 1, ord: 0, position: 0, type: 2, queue: 2, due: 3, ivl: 3, factor: 2500, reps: 2, lapses: 0, data: '' }],
    'crt FROM col': [{ crt: 1_700_000_000 }],
    revlog: [
      { card: 1, noteId: 5, ord: 0, rating: 3, at: 100, duration: 7, type: 0 },
      { card: 1, noteId: 5, ord: 0, rating: 1, at: 200, duration: 8, type: 1 },
    ],
  };
  const collection = await readCollection({
    all: async <T,>(sql: string) => rows[Object.keys(rows).find((key) => sql.includes(key))!] as T[],
  });
  const importIt = () => createNoteRepository(phone).importCollection(collection, { mediaKey: null, keepProgress: true }, () => {});
  await importIt();
  await importIt();
  expect(await phone.all('SELECT rating, reviewed_at, duration, previous_state FROM reviews')).toMatchObject([
    { rating: 3, reviewed_at: 100, duration: 7, previous_state: CardState.New },
    { rating: 1, reviewed_at: 200, duration: 8, previous_state: CardState.Review },
  ]);
});

it('takes over a flag and a pause without losing what the other device studied', async () => {
  await addWord(phone, 'inu');
  await both();
  await answer(tablet, Rating.Good);
  wait(5);
  const card = (await phone.first<{ id: number }>('SELECT id FROM cards'))!.id;
  const study = createStudyRepository(phone);
  const mark = await contentMark(phone);
  await study.setFlagged(card, true);
  await study.bury(card, NOW + 86_400_000);
  expect(await contentMark(phone)).not.toBe(mark);
  await both();
  for (const db of [phone, tablet]) {
    expect(await db.first('SELECT reps, flagged, buried_until FROM cards')).toEqual({ reps: 1, flagged: 1, buried_until: NOW + 86_400_000 });
  }
  wait(5);
  const there = (await tablet.first<{ id: number }>('SELECT id FROM cards'))!.id;
  await createStudyRepository(tablet).setFlagged(there, false);
  await createStudyRepository(tablet).bury(there, 0);
  await both();
  expect(await phone.first('SELECT flagged, buried_until FROM cards')).toEqual({ flagged: 0, buried_until: 0 });
});

it('undo leaves alone what another device answered in the meantime', async () => {
  await addWord(phone, 'inu');
  await both();
  const { id } = (await phone.first<{ id: number }>('SELECT id FROM cards'))!;
  const at = Date.now();
  await answer(phone, Rating.Again);
  await both();
  wait(5);
  await answer(tablet, Rating.Good);
  await both();
  const before = await content(phone);
  expect(await createStudyRepository(phone).undo(id, at)).toBe(false);
  expect(await content(phone)).toEqual(before);
});
