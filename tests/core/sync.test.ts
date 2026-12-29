import { createArchive, packMedia, unpackMedia } from '@/data/archive';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createSyncStateRepository } from '@/data/syncStateRepository';
import { createSync, type Cloud } from '@/services/sync';

import { bytesSource, memoryMedia } from '../support/fixtures';
import { createTestDatabase } from '../support/nodeDatabase';

/** One iCloud account: names and content, as all devices see them. */
type Folder = Map<string, Database | Uint8Array>;

/** The note comes from an imported deck with files: own words have files only for a photo. */
const FROM_A_DECK = `
  INSERT INTO notetypes SELECT 77, name, is_cloze, css, fields, templates FROM notetypes;
  UPDATE notes SET notetype_id = 77, media_key = 'k1'`;

async function snapshot(db: Database): Promise<Database> {
  const copy = await createTestDatabase();
  await copy.transaction(async (tx) => {
    for (const table of ['decks', 'notetypes', 'notes', 'cards', 'reviews', 'deletions']) {
      for (const row of await db.all<Record<string, string | number | null>>(`SELECT * FROM ${table}`)) {
        await tx.run(`INSERT INTO ${table} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`, Object.values(row));
      }
    }
  });
  return copy;
}

async function pack(media: ReturnType<typeof memoryMedia>, key: string): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const archive = createArchive({ write: async (bytes) => void parts.push(bytes) });
  await packMedia(archive, media, key);
  await archive.finish();
  return new Uint8Array(Buffer.concat(parts));
}

async function device(folder: Folder) {
  const db = await createTestDatabase();
  const media = memoryMedia();
  const state = createSyncStateRepository(db);
  const failing = new Set<keyof Cloud>();
  const guard = (method: keyof Cloud) => {
    if (failing.has(method)) throw new Error(`${method} failed`);
  };
  const cloud: Cloud = {
    isAvailable: async () => !failing.has('isAvailable'),
    list: async () => [...folder.keys()],
    remove: async (name) => void folder.delete(name),
    readDatabase: async (name, task) => (guard('readDatabase'), task(folder.get(name) as Database)),
    writeDatabase: async (name) => (guard('writeDatabase'), void folder.set(name, await snapshot(db))),
    readMedia: async (name) => (guard('readMedia'), void (await unpackMedia(bytesSource(folder.get(name) as Uint8Array), media))),
    writeMedia: async (name, key) => (guard('writeMedia'), void folder.set(name, await pack(media, key))),
  };
  const sync = createSync({ db, state, media, cloud });
  await sync.setEnabled(true);
  const words = async () => (await db.all<{ title: string }>('SELECT title FROM notes ORDER BY title')).map((note) => note.title);
  const add = async (word: string) =>
    createNoteRepository(db).addWord(await createDeckRepository(db).ensure('Words'), { word, reading: '', meaning: 'm' });
  return { db, media, state, sync, failing, words, add };
}

const T = new Date(2026, 5, 15).getTime();
const copies = (folder: Folder) => [...folder.keys()].filter((name) => name.endsWith('.kioku'));

it('brings two devices together and then stays quiet', async () => {
  const folder: Folder = new Map();
  const [phone, tablet] = [await device(folder), await device(folder)];
  await phone.add('inu');
  await tablet.add('neko');
  expect(await phone.sync.run(T + 1000)).toBe(false);
  expect(await tablet.sync.run(T + 2000)).toBe(true);
  expect(await phone.sync.run(T + 3000)).toBe(true);
  expect([await phone.words(), await tablet.words()]).toEqual([['inu', 'neko'], ['inu', 'neko']]);
  await tablet.sync.run(T + 4000);
  const before = copies(folder);
  expect(before).toHaveLength(2);
  expect([await phone.sync.run(T + 5000), await tablet.sync.run(T + 6000)]).toEqual([false, false]);
  expect(copies(folder)).toEqual(before);
  expect(await phone.sync.status()).toMatchObject({ finishedAt: T + 5000, problem: null });
});

it('does nothing while it is off', async () => {
  const folder: Folder = new Map();
  const phone = await device(folder);
  await phone.add('inu');
  await phone.sync.setEnabled(false);
  await phone.sync.run(T + 1000);
  expect(folder.size).toBe(0);
});

it('carries images and sounds, and drops those nobody uses', async () => {
  const folder: Folder = new Map();
  const [phone, tablet] = [await device(folder), await device(folder)];
  await phone.add('inu');
  await phone.media.write('k1', '犬.mp3', new Uint8Array([1, 2, 3]));
  await phone.db.transaction((tx) => tx.exec(FROM_A_DECK));
  await phone.sync.run(T + 1000);
  await tablet.sync.run(T + 2000);
  expect(await tablet.media.read('k1', '犬.mp3')).toEqual(new Uint8Array([1, 2, 3]));
  const decks = createDeckRepository(phone.db);
  await decks.remove((await decks.tree(Date.now()))[0].id);
  await phone.sync.run(T + 3000);
  expect([...folder.keys()].filter((name) => name.endsWith('.media'))).toEqual([]);
  await tablet.sync.run(T + 4000);
  expect([await tablet.words(), [...tablet.media.files.keys()]]).toEqual([[], []]);
});

it('keeps the old images until the new ones are here', async () => {
  const folder: Folder = new Map();
  const [phone, tablet] = [await device(folder), await device(folder)];
  await phone.add('inu');
  await phone.media.write('k1', 'a.png', new Uint8Array([1]));
  await phone.db.transaction((tx) => tx.exec(FROM_A_DECK));
  await phone.sync.run(T + 1000);
  await tablet.sync.run(T + 2000);
  // The tablet imports the deck again, and its files do not reach iCloud yet.
  await tablet.media.write('k2', 'a.png', new Uint8Array([2]));
  await tablet.db.transaction((tx) => tx.run("UPDATE notes SET media_key = 'k2', written = written + 1"));
  tablet.failing.add('writeMedia');
  await tablet.sync.run(T + 3000);
  await phone.sync.run(T + 4000);
  expect([...phone.media.files.keys()]).toEqual(['k1/a.png']);
  expect((await phone.sync.status()).problem).toContain('on their way');
  tablet.failing.clear();
  await tablet.sync.run(T + 5000);
  await phone.sync.run(T + 6000);
  expect([...phone.media.files.keys()]).toEqual(['k2/a.png']);
  expect((await phone.sync.status()).problem).toBeNull();
});

it('tells why it failed and catches up later', async () => {
  const folder: Folder = new Map();
  const [phone, tablet] = [await device(folder), await device(folder)];
  await phone.add('inu');
  phone.failing.add('writeDatabase');
  await phone.sync.run(T + 1000);
  expect(await phone.sync.status()).toMatchObject({ finishedAt: null, problem: 'writeDatabase failed' });
  phone.failing.clear();
  await phone.sync.run(T + 2000);
  await tablet.add('neko');
  tablet.failing.add('readDatabase');
  await tablet.sync.run(T + 3000);
  // A copy that cannot be read does not keep this device from saving its own.
  expect(copies(folder)).toHaveLength(2);
  tablet.failing.clear();
  await tablet.sync.run(T + 4000);
  expect(await tablet.words()).toEqual(['inu', 'neko']);
  expect((await tablet.sync.status()).problem).toBeNull();
  tablet.failing.add('isAvailable');
  await tablet.sync.run(T + 5000);
  expect((await tablet.sync.status()).problem).toContain('iCloud');
});

it('takes a name of its own after moving to a new phone', async () => {
  const folder: Folder = new Map();
  const [old, fresh] = [await device(folder), await device(folder)];
  await old.add('inu');
  await old.sync.run(T + 1000);
  const { device: name, pushed } = await old.sync.status();
  // The new phone was set up from a copy of the old one.
  await fresh.state.save({ device: name, pushed });
  await old.add('neko');
  await old.sync.run(T + 2000);
  await fresh.sync.run(T + 3000);
  expect((await fresh.sync.status()).device).not.toBe(name);
  expect(await fresh.words()).toEqual(['inu', 'neko']);
  expect(copies(folder)).toHaveLength(2);
});

it('writes archives that it can read, without leaving the media folder', async () => {
  const media = memoryMedia();
  await media.write('k1', '犬 1.png', new Uint8Array(5000).fill(7));
  await media.write('k1', 'empty.txt', new Uint8Array(0));
  const target = memoryMedia();
  expect(await unpackMedia(bytesSource(await pack(media, 'k1')), target)).toEqual(['k1']);
  expect(target.files).toEqual(media.files);
  expect(await unpackMedia(bytesSource(await pack(media, 'k1')), target)).toEqual([]);

  const parts: Uint8Array[] = [];
  const archive = createArchive({ write: async (bytes) => void parts.push(bytes) });
  for (const name of ['media/../x', 'media/k2/..', 'media/k2/a/b', '../k', 'media/k2/.hidden']) await archive.add(name, new Uint8Array([1]));
  await archive.finish();
  expect(await unpackMedia(bytesSource(new Uint8Array(Buffer.concat(parts))), target)).toEqual([]);
});

it('leaves nothing half filled when unpacking fails', async () => {
  const media = memoryMedia();
  await media.write('k1', 'a', new Uint8Array([1]));
  await media.write('k1', 'b', new Uint8Array([2]));
  const target = memoryMedia();
  const write = target.write;
  target.write = async (key, name, bytes) => {
    if (name === 'b') throw new Error('disk full');
    await write(key, name, bytes);
  };
  await expect(unpackMedia(bytesSource(await pack(media, 'k1')), target)).rejects.toThrow('disk full');
  expect(target.files.size).toBe(0);
});
