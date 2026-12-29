import { acceptedAnswers, spokenText } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { createDeckRepository } from '@/data/deckRepository';
import { mediaKeys } from '@/data/mediaKeys';
import type { MediaStore } from '@/data/mediaStore';
import { restoreBackup } from '@/data/backup';
import { mergeSnapshot } from '@/data/merge';
import { createNoteRepository } from '@/data/noteRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { changeWord, saveWord } from '@/features/cards/saveWord';

import { createTestDatabase } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
const WORD = { word: '出口', reading: 'でぐち', meaning: 'exit' };
const PHOTO = new Uint8Array([1, 2, 3]);

async function setUp() {
  const db = await createTestDatabase();
  const files = new Map<string, Uint8Array>();
  const media: Pick<MediaStore, 'write' | 'remove'> = {
    write: async (key, name, bytes) => void files.set(`${key}/${name}`, bytes),
    remove: async (key) => [...files.keys()].filter((path) => path.startsWith(`${key}/`)).forEach((path) => files.delete(path)),
  };
  return { db, files, media, notes: createNoteRepository(db), decks: createDeckRepository(db), deckId: await createDeckRepository(db).create('Mine') };
}

it('shows the photo of a word with its answer only', async () => {
  const { db, files, media, notes, deckId } = await setUp();
  await saveWord({ notes, media }, deckId, WORD, PHOTO);
  const card = (await createStudyRepository(db).nextCard([deckId], NOW, 9))!;
  expect([...files]).toEqual([[`${card.mediaKey}/photo.jpg`, PHOTO]]);
  const { front, back } = renderCard(card.notetype, card.fields, 0);
  expect(front.html).not.toContain('<img');
  expect(back.html).toContain('<img src="photo.jpg">');
  expect(acceptedAnswers(card.notetype, card.fields, 0)).toEqual(['でぐち', 'exit']);
  expect(spokenText(card.notetype, card.fields)).toBe('でぐち');
});

it('a word without a photo stays plain, also one from an older version', async () => {
  const { db, media, notes, deckId } = await setUp();
  await saveWord({ notes, media }, deckId, WORD, null);
  await db.transaction((tx) => tx.run(`UPDATE notes SET fields = '["出口","でぐち","exit",""]'`));
  const card = (await createStudyRepository(db).nextCard([deckId], NOW, 9))!;
  expect(card.mediaKey).toBeNull();
  expect(renderCard(card.notetype, card.fields, 0).back.html).not.toMatch(/img|photo/);
});

it('leaves no file behind when the word cannot be saved', async () => {
  const { files, media } = await setUp();
  const notes = { addWord: () => Promise.reject(new Error('full')) };
  await expect(saveWord({ notes, media }, 1, WORD, PHOTO)).rejects.toThrow('full');
  expect(files.size).toBe(0);
});

it('tells the other device which photo to fetch, and which to delete with its deck', async () => {
  const [phone, tablet] = [await setUp(), await setUp()];
  await saveWord(phone, phone.deckId, WORD, PHOTO);
  await mergeSnapshot(phone.db, tablet.db);
  const keys = await mediaKeys(phone.db);
  expect(keys).toHaveLength(1);
  expect(await mediaKeys(tablet.db)).toEqual(keys);
  expect(await phone.decks.remove(phone.deckId)).toEqual(keys);
});

it('keeps showing photos after a sync with a device, or a backup, that has an older look of the cards', async () => {
  const [phone, tablet] = [await setUp(), await setUp()];
  await saveWord(phone, phone.deckId, WORD, PHOTO);
  await tablet.notes.addWord(tablet.deckId, { ...WORD, word: '入口' });
  await tablet.db.transaction((tx) => tx.exec(`UPDATE notetypes SET fields = '["Word","Reading","Meaning","Sentence"]', templates = '[{"ord":0,"name":"R","front":"{{Word}}","back":"{{Meaning}}"}]'; UPDATE notes SET written = written + 1000`));
  const showsPhotos = async (db: typeof phone.db) => (await db.first<{ templates: string }>('SELECT templates FROM notetypes'))!.templates.includes('{{Photo}}');
  expect(await showsPhotos(tablet.db)).toBe(false);
  const restored = await setUp();
  await restoreBackup(tablet.db, restored.db, null);
  await mergeSnapshot(tablet.db, phone.db);
  await mergeSnapshot(phone.db, tablet.db);
  for (const { db } of [phone, tablet, restored]) expect(await showsPhotos(db)).toBe(true);
});

describe('changing a word', () => {
  const NEW_PHOTO = new Uint8Array([9]);
  async function withWord() {
    const phone = await setUp();
    await saveWord(phone, phone.deckId, WORD, PHOTO);
    const study = createStudyRepository(phone.db);
    const card = (await study.nextCard([phone.deckId], NOW, 9))!;
    return { ...phone, study, card };
  }

  it('changes the text, keeps the photo and what you know about the word', async () => {
    const { db, notes, media, files, study, card, deckId } = await withWord();
    await db.transaction((tx) => tx.run('UPDATE cards SET reps = 5, state = 2, due = 77'));
    await changeWord({ notes, media }, card.id, { ...WORD, meaning: 'way out', sentence: '出口はどこ' }, 'keep');
    const changed = (await study.card(card.id))!;
    expect(changed.fields).toEqual(['出口', 'でぐち', 'way out', '出口はどこ', '<img src="photo.jpg">']);
    expect(changed.schedule).toMatchObject({ reps: 5, due: 77 });
    expect(changed.mediaKey).toBe(card.mediaKey);
    expect(files.size).toBe(1);
    expect(await notes.search([deckId], 'way out', 9)).toHaveLength(1);
    expect(await notes.search([deckId], 'exit', 9)).toHaveLength(0);
    expect(await notes.ownWord(card.id)).toMatchObject({ word: '出口', meaning: 'way out', mediaKey: card.mediaKey });
  });

  it('replaces and removes the photo together with its file', async () => {
    const { notes, media, files, study, card } = await withWord();
    await changeWord({ notes, media }, card.id, WORD, NEW_PHOTO);
    const { mediaKey } = (await study.card(card.id))!;
    expect(mediaKey).not.toBe(card.mediaKey);
    expect([...files]).toEqual([[`${mediaKey}/photo.jpg`, NEW_PHOTO]]);
    await changeWord({ notes, media }, card.id, WORD, null);
    expect(files.size).toBe(0);
    expect(await study.card(card.id)).toMatchObject({ mediaKey: null, fields: ['出口', 'でぐち', 'exit', '', ''] });
  });

  it('touches nothing when the word is gone, and leaves cards of others alone', async () => {
    const { db, notes, media, files, card } = await withWord();
    await expect(changeWord({ notes, media }, 999, WORD, NEW_PHOTO)).rejects.toThrow('no longer exists');
    expect(files.size).toBe(1);
    await db.transaction((tx) => tx.exec("INSERT INTO notetypes SELECT 77, name, is_cloze, css, fields, templates FROM notetypes; UPDATE notes SET notetype_id = 77"));
    expect(await notes.ownWord(card.id)).toBeNull();
  });

  it('wins over the older text even when the clock of the other device is ahead', async () => {
    const [phone, tablet] = [await withWord(), await setUp()];
    await phone.db.transaction((tx) => tx.run('UPDATE notes SET written = written + 60000'));
    await mergeSnapshot(phone.db, tablet.db);
    const { id } = (await tablet.db.first<{ id: number }>('SELECT id FROM cards'))!;
    await changeWord(tablet, id, { ...WORD, meaning: 'way out' }, 'keep');
    await mergeSnapshot(phone.db, tablet.db);
    expect(await tablet.notes.ownWord(id)).toMatchObject({ meaning: 'way out' });
  });

  it('reaches the other device, also when the photo was taken away', async () => {
    const [phone, tablet] = [await withWord(), await setUp()];
    await mergeSnapshot(phone.db, tablet.db);
    await phone.db.transaction((tx) => tx.run('UPDATE notes SET written = written - 1000'));
    await tablet.db.transaction((tx) => tx.run('UPDATE notes SET written = written - 1000'));
    await changeWord(phone, phone.card.id, { ...WORD, meaning: 'way out' }, null);
    expect(await mergeSnapshot(phone.db, tablet.db)).toEqual([phone.card.mediaKey]);
    await mergeSnapshot(tablet.db, phone.db);
    for (const { db } of [phone, tablet]) {
      expect(await mediaKeys(db)).toEqual([]);
      expect(await db.first('SELECT subtitle FROM notes')).toEqual({ subtitle: 'way out' });
    }
  });
});
