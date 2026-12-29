import { acceptedAnswers, isAccepted } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { withKanaPicture } from '@/courses/kanaPictures';
import { kanjiPicture, withKanjiPicture } from '@/courses/kanjiPictures';
import { newSignOf } from '@/courses/newSign';
import { kanaPicture } from '@/data/kanaPictures';
import { createCourseRepository } from '@/data/courseRepository';
import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { createScheduler } from '@/domain/scheduler';
import { Rating } from '@/domain/types';

import { createTestDatabase } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
let db: Database;
beforeEach(async () => {
  db = await createTestDatabase();
});
const course = async () => (await createDeckRepository(db).tree(NOW))[0];
const install = () => createCourseRepository(db).install('kana', kanaCourse().collection);

/** Answers `count` new cards with `rating` and returns what was asked. */
async function answer(count: number, rating: Rating) {
  const study = createStudyRepository(db);
  const asked: string[] = [];
  for (let i = 0; i < count; i++) {
    const card = (await study.nextCard((await course()).scopeIds, NOW, 1))!;
    const next = createScheduler().preview(card.schedule, NOW)[rating].schedule;
    await study.answer({ cardId: card.id, rating, previous: card.schedule, next, answeredAt: NOW, duration: 1 });
    asked.push(card.fields[0]);
  }
  return asked;
}

it('accepts the romaji of every kana, and every sign appears once', () => {
  const { notetypes, notes } = kanaCourse().collection;
  expect(notes.length).toBe(new Set(notes.map((note) => note.fields[0])).size);
  for (const { fields } of notes) {
    const accepted = acceptedAnswers(notetypes[0], fields, 0);
    expect([fields[0], isAccepted(fields[1], accepted), isAccepted('q', accepted)]).toEqual([fields[0], true, false]);
    expect(fields[2]).not.toBe('');
  }
});

it('starts with the first level only', async () => {
  await install();
  const root = await course();
  expect(root).toMatchObject({ title: 'Kana', course: 'kana', locked: 0, new: 10, known: 0 });
  expect(root.children.map((level) => level.locked)).toEqual([0, ...root.children.slice(1).map(() => 1)]);
  expect(root.children.slice(0, 2).map((level) => level.title)).toEqual(['Hiragana 1', 'Hiragana 2']);
});

it('opens the next level at 90%, not before', async () => {
  await install();
  expect(await answer(8, Rating.Easy)).toEqual([...'あいうえおかきく']);
  expect((await course()).children[1].locked).toBe(1);
  await answer(1, Rating.Easy);
  const { children, known } = await course();
  expect(known).toBe(9);
  expect(children.map((level) => level.locked).slice(0, 3)).toEqual([0, 0, 1]);
  expect((await answer(2, Rating.Easy)).join('')).toBe('こさ');
});

it('does not open a level for answers that were not known', async () => {
  await install();
  await answer(10, Rating.Again);
  expect((await course()).children[1].locked).toBe(1);
});

it('does not mix with a deck of the same name', async () => {
  await createDeckRepository(db).create('Kana');
  await expect(install()).rejects.toThrow('already exists');
});

describe('kanji course', () => {
  const { notetypes, notes, cards, decks } = kanjiCourse().collection;
  const typeOf = (id: number) => notetypes.find((notetype) => notetype.id === id)!;
  const levelOf = new Map(cards.map((card) => [card.noteId, card.deckId]));
  const ofType = (name: string) => notes.filter((note) => typeOf(note.notetypeId).name === name);

  it('accepts what each card teaches, and no field is empty', () => {
    expect(decks).toHaveLength(24);
    expect(new Set(notes.map((note) => note.guid)).size).toBe(notes.length);
    for (const { notetypeId, fields } of notes) {
      const type = typeOf(notetypeId);
      const optional = type.fields.map((name) => name.startsWith('More'));
      expect([fields[0], fields.length, fields.some((field, i) => !field && !optional[i])]).toEqual([fields[0], type.fields.length, false]);
      type.templates.forEach(({ ord, name }) => {
        const right = fields[type.fields.indexOf(name)].split('; ')[0];
        const accepted = acceptedAnswers(type, fields, ord);
        expect([fields[0], isAccepted(right, accepted), isAccepted('xyz', accepted)]).toEqual([fields[0], true, false]);
      });
    }
  });

  it('uses only kanji and parts that were taught before', () => {
    const kanji = new Map(ofType('Kioku Kanji').map((note) => [note.fields[0], levelOf.get(note.id)!]));
    expect(kanji.size).toBe(247);
    for (const { id, fields } of ofType('Kioku Kanji Word')) {
      const late = [...fields[0]].filter((sign) => /[\u4e00-\u9fff]/.test(sign) && !((kanji.get(sign) ?? 99) <= levelOf.get(id)!));
      expect([fields[0], late]).toEqual([fields[0], []]);
    }
    const names = new Map<string, number>();
    for (const note of notes) for (const name of typeOf(note.notetypeId).fields[1] === 'Name' ? [note.fields[1]] : note.fields[7]?.split('; ') ?? []) {
      if (!names.has(name)) names.set(name, levelOf.get(note.id)!);
    }
    for (const { id, fields } of ofType('Kioku Kanji')) {
      const named = [...fields[5].matchAll(/<b>(.*?)<\/b>/g)].map((match) => match[1].toLowerCase());
      const late = named.filter((name) => !([name, name.replace(/s$/, '')].some((form) => (names.get(form) ?? 99) <= levelOf.get(id)!)));
      expect([fields[0], late]).toEqual([fields[0], []]);
    }
  });

  it('lives next to the kana course', async () => {
    await install();
    await createCourseRepository(db).install('kanji', kanjiCourse().collection);
    const [kana, kanji] = await createDeckRepository(db).tree(NOW);
    expect([kana.course, kanji.course]).toEqual(['kana', 'kanji']);
    expect(kanji.children.map((level) => level.locked).slice(0, 2)).toEqual([0, 1]);
    expect(kanji.children.at(-1)!.title).toBe('Level 24');
  });
});

it('a level can be started out of turn, and then its own next level opens', async () => {
  await install();
  const { openLevel } = createCourseRepository(db);
  const fourth = (await course()).children[3];
  await openLevel(fourth.id);
  const opened = (await course()).children[3];
  expect(opened).toMatchObject({ locked: 0, new: 8, unseen: 8 });
  const study = createStudyRepository(db);
  for (let i = 0; i < 8; i++) {
    const card = (await study.nextCard([fourth.id], NOW, 1))!;
    const next = createScheduler().preview(card.schedule, NOW)[Rating.Easy].schedule;
    await study.answer({ cardId: card.id, rating: Rating.Easy, previous: card.schedule, next, answeredAt: NOW, duration: 1 });
  }
  const { children } = await course();
  expect(children.map((level) => level.locked).slice(0, 6)).toEqual([0, 1, 1, 0, 0, 1]);
  // The daily limit counts for the whole course; `unseen` is what can be learned beyond it.
  expect(children[0]).toMatchObject({ new: 2, unseen: 10 });
});

it('a lesson lets you write each sign once, the first time the course shows it', () => {
  for (const { collection } of [kanaCourse(), kanjiCourse()]) {
    const written: string[] = [];
    const seen = new Set<string>();
    for (const { notetypeId, fields } of collection.notes) {
      const notetype = collection.notetypes.find((type) => type.id === notetypeId)!;
      const sign = newSignOf({ notetype, fields, ord: 0 });
      expect(newSignOf({ notetype, fields, ord: 1 })).toBeUndefined();
      if (sign) {
        expect([sign, seen.has(sign)]).toEqual([sign, false]);
        written.push(sign);
      }
      for (const shown of fields[0]) seen.add(shown);
    }
    expect(new Set(written).size).toBe(written.length);
    if (collection.decks[0].name.startsWith('Kanji')) for (const kanji of collection.notes.filter((note) => note.notetypeId === 4)) expect(written).toContain(kanji.fields[0]);
  }
});

it('shows a picture with every single kana, and its hint also in a course that an older version added', () => {
  const { notes, notetypes } = kanaCourse().collection;
  const plain = notes.filter(({ fields }) => {
    const old = renderCard(notetypes[0], [fields[0], fields[1], 'An old hint.', fields[3]], 0).back.html;
    const shown = withKanaPicture(old, fields[0], kanaPicture(fields[0]));
    if (shown === old) return true;
    expect([fields[0], shown.includes(`<div class="hint">${fields[2]}</div>`), shown.includes('An old hint.')]).toEqual([fields[0], true, false]);
    return false;
  });
  // What stays without a picture: two signs said as one beat.
  expect(plain.filter((note) => [...note.fields[0]].length === 1)).toEqual([]);
  expect(notes.length - plain.length).toBe(143);
});

it('shows a picture of every kanji that agrees with its story', () => {
  const { notes, notetypes } = kanjiCourse().collection;
  const plain: string[] = [];
  const wrong: string[] = [];
  for (const { fields, notetypeId } of notes) {
    const notetype = notetypes.find((type) => type.id === notetypeId)!;
    const kind = notetype.fields[0];
    if (kind !== 'Sign' && kind !== 'Kanji') continue;
    const picture = kanjiPicture(kind, fields[0]);
    if (!picture) {
      plain.push(`${kind} ${fields[0]}`);
      continue;
    }
    const story = fields[notetype.fields.indexOf(kind === 'Sign' ? 'Hint' : 'Meaning story')].replace(/<\/?b>/g, '').toLowerCase();
    for (const { emoji, name } of picture.parts) {
      if (!story.includes(name) || !/^\p{RGI_Emoji}$/v.test(emoji)) wrong.push(`${fields[0]} ${emoji} ${name}: ${story}`);
    }
    if (!/^\p{RGI_Emoji}$/v.test(picture.result)) wrong.push(`${fields[0]} ${picture.result}`);
    const { back } = renderCard(notetype, fields, 0);
    const html = withKanjiPicture(back.html, picture, fields[1]);
    expect(html.indexOf(picture.result)).toBeGreaterThan(-1);
    expect(html.indexOf(picture.result)).toBeLessThan(html.indexOf('class="story"'));
  }
  expect(wrong).toEqual([]);
  // A lid and a cloth: no emoji shows them.
  expect(plain).toEqual(['Sign 亠', 'Sign 冖']);
});
