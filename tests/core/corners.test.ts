import { strToU8, zipSync } from 'fflate';

import { isAccepted } from '@/anki/answers';
import { readCollection, type AnkiCollection, type CollectionReader } from '@/anki/collection';
import { isSafeFileName } from '@/anki/package';
import { plainText, renderCard } from '@/anki/render';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { prepareImport } from '@/features/import/deckImporter';

import { bytesSource, fixture, memoryMedia } from '../support/fixtures';
import { createTestDatabase, withNodeCollection } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
let db: Database;
beforeEach(async () => {
  db = await createTestDatabase();
});
const importBytes = async (bytes: Uint8Array, media = memoryMedia()) => {
  const prepared = await prepareImport(bytesSource(bytes), { notes: createNoteRepository(db), media, withCollection: withNodeCollection });
  return prepared.run({ keepProgress: true }, () => {});
};
const card = (front: string, values: Record<string, string>, isCloze = false) =>
  renderCard({ isCloze, fields: Object.keys(values), templates: [{ ord: 0, name: '', front, back: front }] }, Object.values(values), 0).front.html;

describe('damaged files', () => {
  it('fail with an error and leave nothing behind, wherever the damage is', async () => {
    const source = fixture('modern');
    const good = await source.read(0, source.size);
    // Fixed positions, so that a failure can be repeated.
    for (let i = 1; i < 40; i++) {
      const cut = good.slice(0, Math.floor((good.length * i) / 40));
      await expect(importBytes(cut)).rejects.toThrow();
      const flipped = good.slice();
      for (let at = i * 37; at < flipped.length; at += 997) flipped[at] ^= 0xff;
      const media = memoryMedia();
      const worked = await importBytes(flipped, media).then(() => true, (error: unknown) => {
        // Not `instanceof`: errors from Node's SQLite belong to another realm.
        expect(String(error)).toContain('Error');
        return false;
      });
      if (!worked) {
        expect(media.files.size).toBe(0);
        expect(await createDeckRepository(db).tree(NOW)).toEqual([]);
      }
    }
  });

  it('say so when the file is another kind of zip, empty, or not a zip', async () => {
    for (const bytes of [zipSync({ 'word/document.xml': strToU8('<x/>') }), new Uint8Array(0), strToU8('hello')]) {
      await expect(importBytes(bytes)).rejects.toThrow('not an Anki deck');
    }
  });
});

it('skips media names that the file system cannot hold or that leave the folder', () => {
  expect(isSafeFileName('音声.mp3')).toBe(true);
  expect(isSafeFileName('音'.repeat(250) + '.mp3')).toBe(true);
  expect(isSafeFileName('音'.repeat(252) + '.mp3')).toBe(false);
  for (const name of ['../a', 'a/b', '.kioku.html', '', 'a\\b', 'a\0']) expect(isSafeFileName(name)).toBe(false);
});

it('imports what is usable from an inconsistent collection', async () => {
  const rows: Record<string, unknown[]> = {
    sqlite_master: [{ name: 'notetypes' }],
    ' FROM notetypes': [{ id: 7, name: 'T', config: new Uint8Array() }],
    ' FROM fields': [{ ntid: 7, ord: 0, name: 'Front' }],
    ' FROM templates': [{ ntid: 7, ord: 0, name: 'C', config: new Uint8Array() }],
    ' FROM decks': [{ id: 1, name: 'Fine' }],
    ' FROM col': [{ crt: 0 }],
    ' FROM notes': [
      { id: 1, guid: 'a', mid: 7, flds: 'ok', tags: '' },
      { id: 2, guid: 'b', mid: 99, flds: 'no note type', tags: '' },
      { id: 4, guid: 'd', mid: 7, flds: 'lost deck', tags: '' },
    ],
    ' FROM cards': [
      { noteId: 1, deckId: 1, ord: 0 },
      { noteId: 4, deckId: 55, ord: 0 }, // no such deck
      { noteId: 1, deckId: 1, ord: 3 }, // no such template
      { noteId: 2, deckId: 1, ord: 0 },
      { noteId: 3, deckId: 1, ord: 0 }, // no such note
    ].map((row) => ({ position: 0, type: 0, queue: 0, due: 0, ivl: 0, factor: 0, reps: 0, lapses: 0, data: '', ...row })),
  };
  const reader: CollectionReader = {
    all: async <T>(sql: string) => rows[Object.keys(rows).find((key) => sql.includes(key))!] as T[],
  };
  const collection: AnkiCollection = await readCollection(reader);
  const summary = await createNoteRepository(db).importCollection(collection, { mediaKey: null, keepProgress: true }, () => {});
  expect(summary.added).toBe(2);
  expect((await createDeckRepository(db).tree(NOW)).map((deck) => deck.name).sort()).toEqual(['Fine', 'Imported']);
});

describe('templates', () => {
  it('survive mistakes of the deck author', () => {
    expect(card('{{Missing}}{{A}}', { A: 'x' })).toBe('x');
    expect(card('{{#A}}open', { A: 'x' })).toContain('open');
    expect(card('{{/A}}{{A}}', { A: 'x' })).toContain('x');
    expect(card('{{ A }}', { A: '$& $1' })).toBe('$& $1');
    expect(card('{{#A}}{{#B}}both{{/B}}{{/A}}', { A: '1', B: '' })).toBe('');
  });

  it('show pictures whose names have a special meaning in an address', () => {
    expect(card('{{A}}', { A: '<img alt="x" src="50% #1 &amp; a?.png">' })).toBe('<img alt="x" src="50%25 %231 %26 a%3F.png">');
    expect(card('{{A}}', { A: "<img src='a%20b.png'>" })).toBe("<img src='a%20b.png'>");
    expect(card('{{A}}', { A: '<img src="data:image/png;base64,A#B">' })).toBe('<img src="data:image/png;base64,A#B">');
  });

  it('stay fast on very long input', () => {
    const started = Date.now();
    card('{{A}}', { A: '<'.repeat(50_000) });
    card('{{#A}}'.repeat(2_000), { A: 'x' });
    card('{{cloze:A}}', { A: '{{c1::'.repeat(2_000) }, true);
    card('{{furigana:A}}', { A: 'あ['.repeat(5_000) });
    plainText('<style>'.repeat(5_000));
    isAccepted('a'.repeat(5_000), ['b'.repeat(5_000)]);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe('names and searches with special characters', () => {
  it('are taken literally', async () => {
    const decks = createDeckRepository(db);
    const id = await decks.create(`100%_'"; DROP TABLE cards;--`);
    await decks.create('100xx');
    const notes = createNoteRepository(db);
    await notes.addWord(id, { word: '<b>犬</b> & {{Meaning}}', reading: '', meaning: `50%_'"` });
    expect(await notes.search([id], `50%_'"`, 10)).toHaveLength(1);
    expect(await notes.search([id], '5%', 10)).toHaveLength(0);
    await decks.remove(id);
    expect((await decks.tree(NOW)).map((deck) => deck.name)).toEqual(['100xx']);
  });
});

it('counts statistics by study day, across midnight and in every time zone offset', async () => {
  const id = await createDeckRepository(db).create('D');
  await createNoteRepository(db).addWord(id, { word: 'a', reading: '', meaning: 'b' });
  const add = (at: Date, duration: number) =>
    db.transaction((tx) =>
      tx.run(`INSERT INTO reviews (card_id, rating, reviewed_at, duration, previous_state, previous) SELECT id, 3, ?, ?, 2, '{}' FROM cards`, [at.getTime(), duration]),
    );
  await add(new Date(2026, 5, 13, 23, 59), 1000);
  await add(new Date(2026, 5, 15, 3, 59, 59), 2000); // still the 14th
  await add(new Date(2026, 5, 15, 4, 0, 0), 4000);
  const stats = await createStatsRepository(db).overview(NOW);
  expect(stats.today).toEqual({ reviews: 1, duration: 4000 });
  expect(stats.streak).toBe(3);
  expect(stats.history.slice(-3)).toEqual([1, 1, 1]);
  expect(stats.averageAnswer).toBeCloseTo(7000 / 3);
});
