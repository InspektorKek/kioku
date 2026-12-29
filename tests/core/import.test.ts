import { NotAnAnkiPackageError } from '@/anki/package';
import { renderCard } from '@/anki/render';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { createScheduler } from '@/domain/scheduler';
import { CardState, Rating } from '@/domain/types';
import { prepareImport } from '@/features/import/deckImporter';

import { bytesSource, fixture, memoryMedia, type FixtureName } from '../support/fixtures';
import { createTestDatabase, withNodeCollection } from '../support/nodeDatabase';

const KEEP = { keepProgress: true };
const NOW = new Date(2026, 5, 15, 12).getTime();

let db: Database;
let media: ReturnType<typeof memoryMedia>;
beforeEach(async () => {
  db = await createTestDatabase();
  media = memoryMedia();
});
const prepare = (name: FixtureName) =>
  prepareImport(fixture(name), { notes: createNoteRepository(db), media, withCollection: withNodeCollection });

describe.each(['legacy', 'modern'] as const)('import of a %s Anki export', (format) => {
  it('previews decks before anything is written', async () => {
    const { preview } = await prepare(format);
    expect(preview).toEqual({
      decks: [
        { name: 'Test Japanese::Cloze', cards: 2 },
        { name: 'Test Japanese::Vocab', cards: 5 },
      ],
      notes: 6,
      cards: 7,
      media: 2,
      studied: 0,
    });
    expect(await createDeckRepository(db).tree(NOW)).toEqual([]);
  });

  it('is ready to study right after import', async () => {
    const progress: number[] = [];
    const summary = await (await prepare(format)).run(KEEP, (value) => progress.push(value));
    expect(summary).toMatchObject({ added: 7, updated: 0, unusedMedia: [] });
    expect(progress.at(-1)).toBe(1);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect([...media.files.keys()].map((file) => file.split('/')[1]).sort()).toEqual(['tone.wav', '図.png']);

    const [root] = await createDeckRepository(db).tree(NOW);
    expect(root).toMatchObject({ title: 'Test Japanese', total: 7, new: 7 });

    const vocab = root.children.find((deck) => deck.title === 'Vocab')!;
    const card = (await createStudyRepository(db).nextCard(vocab.scopeIds, NOW, 10))!;
    const { front, back } = renderCard(card.notetype, card.fields, card.ord);
    expect(front.html).toContain('日本');
    expect(front.html).toContain('<img src="図.png">');
    expect(front.html).not.toContain('にほん');
    expect(back.html).toContain('<ruby>日本<rt>にほん</rt></ruby>');
    expect(back.sounds).toEqual(['tone.wav']);
    expect(card.notetype.css).toContain('.jp{font-size:44px}');
  });

  it('keeps progress when the same deck is imported again', async () => {
    await (await prepare(format)).run(KEEP, () => {});
    const study = createStudyRepository(db);
    const [root] = await createDeckRepository(db).tree(NOW);
    const card = (await study.nextCard(root.scopeIds, NOW, 10))!;
    const next = createScheduler().preview(card.schedule, NOW)[Rating.Easy].schedule;
    await study.answer({ cardId: card.id, rating: Rating.Easy, previous: card.schedule, next, answeredAt: NOW, duration: 1 });

    expect(await (await prepare(format)).run(KEEP, () => {})).toMatchObject({ added: 0, updated: 7 });
    expect(media.files.size).toBe(2); // The first folder is gone.
    expect((await study.card(card.id))!.schedule).toEqual(next);
  });

  it('leaves nothing behind when cancelled', async () => {
    const controller = new AbortController();
    const prepared = await prepare(format);
    await expect(prepared.run(KEEP, () => controller.abort(), controller.signal)).rejects.toThrow();
    expect(media.files.size).toBe(0);
    expect(await createDeckRepository(db).tree(NOW)).toEqual([]);
  });
});

it('keeps images and sounds when the deck is imported again without media', async () => {
  await (await prepare('modern')).run(KEEP, () => {});
  const keyOf = () => db.all('SELECT DISTINCT media_key FROM notes');
  const before = await keyOf();
  const notes = createNoteRepository(db);
  await prepareImport(fixture('modern'), {
    media,
    withCollection: withNodeCollection,
    notes: { importCollection: (collection, options, ...rest) => notes.importCollection(collection, { ...options, mediaKey: null }, ...rest) },
  }).then((prepared) => prepared.run(KEEP, () => {}));
  expect(await keyOf()).toEqual(before);
});

it('does not touch the files of an imported deck when a later import is cancelled', async () => {
  await (await prepare('modern')).run(KEEP, () => {});
  const before = new Map(media.files);
  const controller = new AbortController();
  const again = await prepare('modern');
  await expect(again.run(KEEP, () => controller.abort(), controller.signal)).rejects.toThrow();
  expect(media.files).toEqual(before);
});

it('names the deck you renamed here, and adds no empty one', async () => {
  await (await prepare('modern')).run(KEEP, () => {});
  const decks = createDeckRepository(db);
  await decks.rename((await decks.tree(NOW))[0].id, 'Mine');
  const summary = await (await prepare('modern')).run(KEEP, () => {});
  expect(summary.deck).toMatch(/^Mine::/);
  expect((await decks.tree(NOW)).map((deck) => deck.title)).toEqual(['Mine']);
});

it('treats both formats of one deck as the same deck', async () => {
  await (await prepare('legacy')).run(KEEP, () => {});
  expect(await (await prepare('modern')).run(KEEP, () => {})).toMatchObject({ added: 0, updated: 7 });
});

it('explains when the file is not an Anki deck', async () => {
  const deps = { notes: createNoteRepository(db), media, withCollection: withNodeCollection };
  await expect(prepareImport(bytesSource(new Uint8Array(100)), deps)).rejects.toThrow(NotAnAnkiPackageError);
});

describe('progress made in Anki', () => {
  const cards = () =>
    db.all<{ title: string; state: number; due: number; days: number; stability: number; reps: number; suspended: number }>(
      `SELECT n.title, c.state, c.due, c.scheduled_days AS days, c.stability, c.reps, c.suspended
       FROM cards c JOIN notes n ON n.id = c.note_id ORDER BY n.title`,
    );

  it('continues where Anki stopped', async () => {
    const prepared = await prepare('progress');
    expect(prepared.preview).toMatchObject({ cards: 3, studied: 1 });
    await prepared.run(KEEP, () => {});
    const [known, fresh, paused] = await cards();
    expect(known).toMatchObject({ title: 'known', state: CardState.Review, days: 30, stability: 30, reps: 5 });
    // Exported on the day the fixture was made, due 10 days later.
    expect(known.due).toBeGreaterThan(new Date(2026, 0, 1).getTime());
    expect(fresh).toMatchObject({ title: 'new', state: CardState.New, reps: 0, suspended: 0 });
    expect(paused).toMatchObject({ title: 'paused', suspended: 1 });
  });

  it('starts from the beginning when asked to', async () => {
    await (await prepare('progress')).run({ keepProgress: false }, () => {});
    expect((await cards()).every((card) => card.state === CardState.New && card.suspended === 0)).toBe(true);
  });

  it('reaches cards that were imported before but never studied here', async () => {
    await (await prepare('progress')).run({ keepProgress: false }, () => {});
    await (await prepare('progress')).run(KEEP, () => {});
    expect((await cards())[0]).toMatchObject({ state: CardState.Review, reps: 5 });
  });
});
