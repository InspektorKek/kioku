import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { acceptedAnswers, isAccepted, sayable } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { courseSpeech } from '@/courses/courseSpeech';
import { kanjiCourse } from '@/courses/kanji';
import { cardKanjiPicture, showsDrawing } from '@/courses/kanjiPictures';
import { newSignOf } from '@/courses/newSign';
import { wanikaniCourse } from '@/courses/wanikani';
import { createCourseRepository } from '@/data/courseRepository';
import { createDeckRepository } from '@/data/deckRepository';
import { writableSigns } from '@/data/strokes';
import { createStudyRepository } from '@/data/studyRepository';
import { KNOWN_TO_UNLOCK } from '@/domain/courses';
import { createScheduler } from '@/domain/scheduler';
import { Rating } from '@/domain/types';

import { createTestDatabase } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
/** The bundled recordings, by word and reading. */
const recordings = new Set([...readFileSync(join(__dirname, '../../src/data/wordSounds.ts'), 'utf8').matchAll(/'(.+)\|(.+)': require\(/g)].map((match) => `${match[1]}|${match[2]}`));
const course = wanikaniCourse();
const { notetypes, notes, cards, decks } = course.collection;
const typeOf = (id: number) => notetypes.find((notetype) => notetype.id === id)!;
const notesOf = (name: string) => notes.filter((note) => typeOf(note.notetypeId).name === name);
const noteOf = (name: string, word: string) => {
  const note = notesOf(name).find((candidate) => candidate.fields[0] === word);
  if (!note) throw new Error(`No ${name} note for ${word}`);
  return note;
};

it('has 60 levels of every subject, in level order', () => {
  expect(decks).toHaveLength(60);
  expect(decks.map((deck) => deck.name)).toEqual(Array.from({ length: 60 }, (_, i) => `WaniKani::Level ${i + 1}`));
  expect(notes).toHaveLength(9721);
  expect(new Set(notes.map((note) => note.guid)).size).toBe(notes.length);
  expect(notes.find((note) => note.guid === 'kioku-wanikani-1')).toBeDefined();
  expect([...notetypes.map((notetype) => notetype.id)].sort()).toEqual([6, 7, 8, 9]);
  expect(notesOf('Kioku WaniKani Radical')).toHaveLength(503);
  expect(notesOf('Kioku WaniKani Kanji')).toHaveLength(2098);
  expect(notesOf('Kioku WaniKani Word')).toHaveLength(7060);
  expect(notesOf('Kioku WaniKani Kana Word')).toHaveLength(60);
  expect(cards).toHaveLength(18879);
  expect(new Set(notes.map((note) => note.notetypeId)).size).toBe(4);

  // Each level keeps the dataset order: radicals, then kanji, then words, then kana words.
  const rank = { radical: 0, kanji: 1, vocabulary: 2, kana_vocabulary: 3 } as Record<string, number>;
  const byDeck = new Map<number, number[]>();
  const typeByNote = new Map(notes.map((note) => [note.id, notetypes.find((type) => type.id === note.notetypeId)!.name]));
  for (const card of cards) {
    const type = typeByNote.get(card.noteId)!;
    const kind = type === 'Kioku WaniKani Radical' ? 'radical' : type === 'Kioku WaniKani Kanji' ? 'kanji' : type === 'Kioku WaniKani Word' ? 'vocabulary' : 'kana_vocabulary';
    const seen = byDeck.get(card.deckId) ?? [];
    seen.push(rank[kind]);
    byDeck.set(card.deckId, seen);
  }
  for (const [deck, seen] of byDeck) expect([deck, seen]).toEqual([deck, [...seen].sort((a, b) => a - b)]);
});

it('renders the stories, hints and accepted answers of a radical, a kanji and a word', () => {
  const radical = noteOf('Kioku WaniKani Radical', '一');
  const radicalType = typeOf(radical.notetypeId);
  expect(renderCard(radicalType, radical.fields, 0).front.html).toContain('一');
  expect(renderCard(radicalType, radical.fields, 0).back.html).toContain('horizontal stroke');
  expect(renderCard(radicalType, radical.fields, 0).back.html).toContain('<b>ground</b>');
  const radicalAccepted = acceptedAnswers(radicalType, radical.fields, 0);
  expect(isAccepted('ground', radicalAccepted)).toBe(true);
  expect(isAccepted('Ground', radicalAccepted)).toBe(true);
  expect(isAccepted('fins', radicalAccepted)).toBe(false);
  // The 18 radicals without a character show the dataset's drawing instead.
  const drawings = notesOf('Kioku WaniKani Radical').filter((note) => note.fields[0].startsWith('<svg'));
  expect(drawings).toHaveLength(18);
  expect(renderCard(radicalType, drawings[0].fields, 0).front.html).toContain('<svg');

  const kanji = noteOf('Kioku WaniKani Kanji', '大');
  const kanjiType = typeOf(kanji.notetypeId);
  const meaning = renderCard(kanjiType, kanji.fields, 0);
  expect(meaning.front.html).toContain('大');
  expect(meaning.back.html).toContain('radical');
  expect(meaning.back.html).toContain('<details class="hint"><summary>Hint</summary>');
  const kanjiMeanings = acceptedAnswers(kanjiType, kanji.fields, 0);
  expect(isAccepted('big', kanjiMeanings)).toBe(true);
  expect(isAccepted('Large', kanjiMeanings)).toBe(true);
  expect(isAccepted('small', kanjiMeanings)).toBe(false);
  const reading = renderCard(kanjiType, kanji.fields, 1);
  expect(reading.back.html).toContain('Tie Dye');
  expect(reading.back.html).toContain('summary>Hint');
  const kanjiReadings = acceptedAnswers(kanjiType, kanji.fields, 1);
  for (const typed of ['たい', 'だい', 'tai', 'dai']) expect([typed, isAccepted(typed, kanjiReadings)]).toEqual([typed, true]);
  expect(isAccepted('いち', kanjiReadings)).toBe(false);
  expect(courseSpeech({ notetype: kanjiType, fields: kanji.fields, ord: 1 })).toBe('たい');
  expect(courseSpeech({ notetype: kanjiType, fields: kanji.fields, ord: 0 })).toBe('');

  const word = noteOf('Kioku WaniKani Word', '一');
  const wordType = typeOf(word.notetypeId);
  const wordMeaning = renderCard(wordType, word.fields, 0);
  expect(wordMeaning.back.html).toContain('same meaning as the kanji');
  expect(wordMeaning.back.html).toContain('class="context"');
  expect(wordMeaning.back.html).toContain('This lemon weighs a kilogram');
  expect(wordMeaning.back.html).toContain('numeral');
  expect(isAccepted('one', acceptedAnswers(wordType, word.fields, 0))).toBe(true);
  const wordReading = renderCard(wordType, word.fields, 1);
  expect(wordReading.back.html).toContain("on'yomi reading");
  const wordReadings = acceptedAnswers(wordType, word.fields, 1);
  for (const typed of ['いち', 'ichi']) expect([typed, isAccepted(typed, wordReadings)]).toEqual([typed, true]);
  expect(isAccepted('one', wordReadings)).toBe(false);
  expect(courseSpeech({ notetype: wordType, fields: word.fields, ord: 1 })).toBe('いち');

  const kanaWord = notesOf('Kioku WaniKani Kana Word').find((note) => note.fields[0] === 'ちょっと')!;
  expect(kanaWord).toBeDefined();
  const kanaType = typeOf(kanaWord.notetypeId);
  expect(kanaType.templates).toHaveLength(1);
  expect(renderCard(kanaType, kanaWord.fields, 0).back.html).toContain('chortle');
  const kanaAccepted = acceptedAnswers(kanaType, kanaWord.fields, 0);
  expect(isAccepted('A Little', kanaAccepted)).toBe(true);
  expect(isAccepted('little', kanaAccepted)).toBe(true);
  expect(isAccepted('moment', kanaAccepted)).toBe(true);
  expect(isAccepted('often', kanaAccepted)).toBe(false);
});

it('keeps no WaniKani markup and only safe HTML in the generated data', () => {
  const leftover: string[] = [];
  const unsafe: string[] = [];
  const tag = /<\/?(?:b|em|i|span|div)(?:\s[^<>]*)?>/gi;
  for (const note of notes) {
    const notetype = typeOf(note.notetypeId);
    expect(note.fields).toHaveLength(notetype.fields.length);
    for (const field of note.fields) {
      if (/<\/?\s*(?:radical|kanji|vocabulary|reading|vocabuarly|erading)\b/i.test(field)) leftover.push(`${notetype.name} ${note.fields[0]} ${field.slice(0, 80)}`);
      const withoutSvg = field.replace(/<svg[\s\S]*?<\/svg>/g, '');
      for (const found of withoutSvg.match(/<[^<>]*>/g) ?? []) {
        if (!tag.test(found)) unsafe.push(`${notetype.name} ${note.fields[0]} ${found}`);
        tag.lastIndex = 0;
      }
      const plain = withoutSvg.replace(/<\/?(?:b|em|i|span|div)(?:\s[^<>]*)?>/gi, '');
      if (/[<>]/.test(plain)) unsafe.push(`${notetype.name} ${note.fields[0]} ${plain.match(/.{0,20}[<>].{0,20}/)?.[0]}`);
    }
  }
  expect(leftover).toEqual([]);
  expect(unsafe.slice(0, 5)).toEqual([]);
});

it('installs with level 1 open and unlocks level 2 at 90%', async () => {
  const db = await createTestDatabase();
  const repo = createCourseRepository(db);
  await repo.install('wanikani', course.collection);
  const decksOf = () => createDeckRepository(db).tree(NOW);
  const root = (await decksOf())[0];
  expect(root).toMatchObject({ title: 'WaniKani', course: 'wanikani', locked: 0, known: 0 });
  expect(root.children.map((level) => level.title)).toEqual(Array.from({ length: 60 }, (_, i) => `Level ${i + 1}`));
  expect(root.children.slice(1).every((level) => level.locked === 1)).toBe(true);
  expect(root.children[0].locked).toBe(0);

  const levelOne = cards.filter((card) => card.deckId === 1).length;
  const needed = Math.ceil(levelOne * KNOWN_TO_UNLOCK);
  const study = createStudyRepository(db);
  const scheduler = createScheduler();
  const answerEasy = async () => {
    const card = (await study.nextCard(root.scopeIds, NOW, 1000))!;
    const next = scheduler.preview(card.schedule, NOW)[Rating.Easy].schedule;
    await study.answer({ cardId: card.id, rating: Rating.Easy, previous: card.schedule, next, answeredAt: NOW, duration: 1 });
  };
  for (let i = 0; i < needed - 1; i++) await answerEasy();
  expect((await decksOf())[0].children[1].locked).toBe(1);
  await answerEasy();
  const unlocked = (await decksOf())[0];
  expect(unlocked.children.map((level) => level.locked).slice(0, 3)).toEqual([0, 0, 1]);
  expect(unlocked.known).toBe(needed);
}, 60_000);

/** The alternatives of an answer field, split as the app splits them: by comma, slash and semicolon, without notes in brackets. */
const pieces = (value: string) =>
  value
    .replace(/<br\s*\/?>|<\/?(div|p|li)[^>]*>/gi, ';')
    .replace(/\([^)]*\)|（[^）]*）/g, ' ')
    .split(/[,;/、；・]/)
    .map((part) => part.trim())
    .filter((part) => /[\p{L}\p{N}]/u.test(part) && part.length <= 60 && !/^\d+$/.test(part));

it('accepts every meaning and reading it teaches when it is typed', () => {
  const wrong: string[] = [];
  let checked = 0;
  for (const note of notes) {
    const notetype = typeOf(note.notetypeId);
    for (const template of notetype.templates) {
      const accepted = acceptedAnswers(notetype, note.fields, template.ord);
      const typed = /\{\{type:([^{}]+)\}\}/.exec(template.front)![1];
      for (const piece of pieces(note.fields[notetype.fields.indexOf(typed)])) {
        checked++;
        if (!isAccepted(piece, accepted)) wrong.push(`${notetype.name} ${note.fields[0]} ${template.name} ${JSON.stringify(piece)} => ${JSON.stringify(accepted)}`);
      }
      if (isAccepted('zzz', accepted)) wrong.push(`${notetype.name} ${note.fields[0]} ${template.name} accepts zzz`);
    }
  }
  expect([wrong.slice(0, 10), checked]).toEqual([[], checked]);
  expect(checked).toBeGreaterThan(25_000);
});

it('speaks the primary reading of a reading card, and keeps a meaning card silent', () => {
  // The recordings as the app looks them up, read from their source: their sound files do not load in these tests.
  const bundled = (word: string, reading: string) => recordings.has(`${word}|${reading}`);
  const spoken = new Set<string>();
  for (const note of notes) {
    const notetype = typeOf(note.notetypeId);
    for (const template of notetype.templates) {
      const speech = courseSpeech({ notetype, fields: note.fields, ord: template.ord });
      if (template.name === 'Reading') {
        const primary = note.fields[notetype.fields.indexOf('Reading')].split('; ')[0];
        expect([notetype.name, note.fields[0], speech]).toEqual([notetype.name, note.fields[0], sayable(primary)]);
        expect([notetype.name, note.fields[0], speech, /[a-z]/i.test(speech)]).toEqual([notetype.name, note.fields[0], speech, false]);
        if (bundled(note.fields[0], speech)) spoken.add(`${note.fields[0]}|${speech}`);
      } else {
        expect([notetype.name, note.fields[0], speech, bundled(note.fields[0], speech)]).toEqual([notetype.name, note.fields[0], '', false]);
      }
    }
  }
  // The bundled recordings of Tofugu and WaniKani are used where the word and its reading match one of them.
  expect(spoken.size).toBe(386);
  const word = noteOf('Kioku WaniKani Word', '一つ');
  expect(bundled(word.fields[0], courseSpeech({ notetype: typeOf(word.notetypeId), fields: word.fields, ord: 1 }))).toBe(true);
});

it('lets a WaniKani kanji lesson write the kanji, and skips the ones without strokes', () => {
  const kanjiType = typeOf(noteOf('Kioku WaniKani Kanji', '大').notetypeId);
  const written: string[] = [];
  const missing: string[] = [];
  for (const note of notesOf('Kioku WaniKani Kanji')) {
    const sign = note.fields[0];
    expect(newSignOf({ notetype: kanjiType, fields: note.fields, ord: 0 })).toBe(sign);
    expect(newSignOf({ notetype: kanjiType, fields: note.fields, ord: 1 })).toBeUndefined();
    if (writableSigns(sign).includes(sign)) written.push(sign);
    else missing.push(sign);
  }
  // Every kanji is written once, the first time the course shows it, and only when its strokes are known.
  expect([written.length, new Set(written).size]).toEqual([2047, 2047]);
  expect(missing).toHaveLength(51);
  for (const sign of ['々', '頁', '苺']) expect(missing).toContain(sign);
  expect(writableSigns('頁')).toEqual([]);
  for (const name of ['Kioku WaniKani Radical', 'Kioku WaniKani Word', 'Kioku WaniKani Kana Word']) {
    const type = notetypes.find((notetype) => notetype.name === name)!;
    expect(newSignOf({ notetype: type, fields: notesOf(name)[0].fields, ord: 0 })).toBeUndefined();
  }
});

it('shows the WaniKani mnemonic illustration of a radical on the meaning card between the meaning and its story', () => {
  const radicalType = typeOf(noteOf('Kioku WaniKani Radical', '一').notetypeId);
  expect(radicalType.css).toContain('.mnemonic { width: min(70vw, 220px); aspect-ratio: 1;');
  expect(radicalType.css).toContain('background: #e7f1fc;');
  expect(radicalType.css).toContain('.mnemonic svg { display: block; width: 100%; height: 100%; }');

  const withPicture = notesOf('Kioku WaniKani Radical').filter((note) => note.fields[5] !== '');
  expect(withPicture).toHaveLength(249);
  // Every illustration is the dataset's svg with the dataset's alt text.
  for (const note of withPicture) {
    expect([note.fields[0].length, note.fields[5].startsWith('<div class="mnemonic" role="img" aria-label="')]).toEqual([note.fields[0].length, true]);
    expect(note.fields[5]).toMatch(/<svg[\s>][\s\S]*<\/svg><\/div>$/);
    expect(note.fields[5]).not.toMatch(/<script|aria-hidden/i);
  }

  const radical = noteOf('Kioku WaniKani Radical', '一');
  const { front, back } = renderCard(radicalType, radical.fields, 0);
  const plate = /<div class="mnemonic" role="img" aria-label="([^"]*)">(<svg[\s\S]*<\/svg>)<\/div>/.exec(back.html);
  expect(plate?.[1]).toBe('The surface of the ground, corresponding to the horizontal line of the radical.');
  expect(plate?.[2]).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1420 1420">');
  expect(plate?.[2]).toContain('</svg>');
  // Meaning, then the illustration, then the story.
  expect(back.html.indexOf('class="main"')).toBeLessThan(back.html.indexOf('class="mnemonic"'));
  expect(back.html.indexOf('class="mnemonic"')).toBeLessThan(back.html.indexOf('class="story"'));
  expect(back.html).toContain('<b>ground</b>');
  // No picture on the question, and no emoji strip anywhere.
  expect(front.html).not.toContain('mnemonic');
  expect(front.html).not.toContain('<svg');
  expect(back.html).not.toContain('aria-hidden="true"');
});

it('shows no picture and no emoji strip for a radical that has no illustration', () => {
  const radicalType = typeOf(noteOf('Kioku WaniKani Radical', 'ラ').notetypeId);
  const plain = notesOf('Kioku WaniKani Radical').filter((note) => note.fields[5] === '');
  expect(plain).toHaveLength(503 - 249);
  // The 18 radicals that have a drawing instead of a character have no mnemonic illustration either.
  for (const note of notesOf('Kioku WaniKani Radical').filter((candidate) => candidate.fields[0].startsWith('<svg'))) expect(note.fields[5]).toBe('');
  const radical = noteOf('Kioku WaniKani Radical', 'ラ');
  expect(radical.fields[5]).toBe('');
  const { front, back } = renderCard(radicalType, radical.fields, 0);
  for (const html of [front.html, back.html]) {
    expect(html).not.toContain('mnemonic');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('aria-hidden="true"');
  }
});

it('shows the SonnaKanji drawing and the WaniKani illustrations, and keeps the emoji pictures in the kanji course', () => {
  for (const name of ['Kioku WaniKani Radical', 'Kioku WaniKani Kanji', 'Kioku WaniKani Word', 'Kioku WaniKani Kana Word']) {
    const type = notetypes.find((notetype) => notetype.name === name)!;
    const note = notesOf(name)[0];
    for (const template of type.templates) {
      expect([name, template.ord, cardKanjiPicture(type, note.fields, template.ord)]).toEqual([name, template.ord, undefined]);
      for (const html of [renderCard(type, note.fields, template.ord).front.html, renderCard(type, note.fields, template.ord).back.html]) {
        expect([name, template.ord, /aria-hidden="true"|flex-wrap:wrap/.test(html)]).toEqual([name, template.ord, false]);
      }
    }
    expect([name, showsDrawing({ isCourse: true, notetype: { name }, ord: 0 })]).toEqual([name, name === 'Kioku WaniKani Kanji']);
    expect(showsDrawing({ isCourse: true, notetype: { name }, ord: 1 })).toBe(false);
  }
  expect(showsDrawing({ isCourse: false, notetype: { name: 'Kioku WaniKani Kanji' }, ord: 0 })).toBe(false);
  // The kanji course keeps its emoji pictures and its drawing.
  const kanjiCourseContent = kanjiCourse().collection;
  const kanjiType = kanjiCourseContent.notetypes.find((notetype) => notetype.name === 'Kioku Kanji')!;
  const kanjiNote = kanjiCourseContent.notes.find((note) => note.fields[0] === '大' && note.notetypeId === kanjiType.id)!;
  expect(cardKanjiPicture(kanjiType, kanjiNote.fields, 0)?.result).toBeTruthy();
  expect(cardKanjiPicture(kanjiType, kanjiNote.fields, 1)).toBeUndefined();
  expect(showsDrawing({ isCourse: true, notetype: kanjiType, ord: 0 })).toBe(true);
});

it('generates the same files from the dataset every time', () => {
  const dataset = join(homedir(), 'src', 'wanikani-data');
  if (!existsSync(dataset)) return;
  const folder = join(__dirname, '../../src/courses/wanikani');
  const digest = () =>
    createHash('sha256')
      .update(readdirSync(folder).sort().map((file) => [file, createHash('sha256').update(readFileSync(join(folder, file))).digest('hex')].join(':')).join('\n'))
      .digest('hex');
  const script = join(__dirname, '../../scripts/build-wanikani.mjs');
  const before = digest();
  execFileSync(process.execPath, [script, dataset]);
  expect(digest()).toBe(before);
  execFileSync(process.execPath, [script, dataset]);
  expect(digest()).toBe(before);
  expect(readFileSync(join(folder, 'levels.ts'), 'utf8')).toContain('Do not edit.');
  expect(JSON.parse(readFileSync(join(folder, 'level-01.json'), 'utf8')).note).toContain('Do not edit.');
}, 120_000);
