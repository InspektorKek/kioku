import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { acceptedAnswers, isAccepted, sayable, splitAnswers } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { courseSpeech } from '@/courses/courseSpeech';
import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { cardKanjiPicture, showsDrawing } from '@/courses/kanjiPictures';
import { newSignOf } from '@/courses/newSign';
import { mnemonicKey, showsMnemonic, wanikaniCourse, withMnemonic, type WanikaniMnemonic } from '@/courses/wanikani';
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
/** The course ships as two assets of the app; these tests read them as files, as the build does. */
const ROOT = join(__dirname, '../..');
const DATA = join(ROOT, 'assets/wanikani');
const levelsText = readFileSync(join(DATA, 'levels.data'), 'utf8');
const mnemonics = JSON.parse(readFileSync(join(DATA, 'mnemonics.data'), 'utf8')) as Record<string, [string, string]>;
const mnemonicOf = (key: string): WanikaniMnemonic | undefined => {
  const found = mnemonics[key];
  return found && { alt: found[0], svg: found[1] };
};
const course = wanikaniCourse(levelsText);
const { notetypes, notes, cards, decks } = course.collection;
const typeOf = (id: number) => notetypes.find((notetype) => notetype.id === id)!;
const notesOf = (name: string) => notes.filter((note) => typeOf(note.notetypeId).name === name);
const noteOf = (name: string, word: string) => {
  const note = notesOf(name).find((candidate) => candidate.fields[0] === word);
  if (!note) throw new Error(`No ${name} note for ${word}`);
  return note;
};
/** Everything a drawing of the dataset must never hold, and the one shape it must have. */
const UNSAFE_SVG = /<script|<foreignObject|<a[\s>]|\son[a-z]+\s*=|javascript:/i;
const ONE_SVG = /^<svg[\s>](?:(?!<\/svg>)[\s\S])*<\/svg>$/;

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

it('keeps no WaniKani markup, no entity escaped twice and only safe HTML in the generated data', () => {
  const leftover: string[] = [];
  const unsafe: string[] = [];
  const tag = /<\/?(?:b|em|i|span|div)(?:\s[^<>]*)?>/gi;
  for (const note of notes) {
    const notetype = typeOf(note.notetypeId);
    expect(note.fields).toHaveLength(notetype.fields.length);
    for (const field of note.fields) {
      if (/<\/?\s*(?:radical|kanji|vocabulary|reading|vocabuarly|erading)\b/i.test(field)) leftover.push(`${notetype.name} ${note.fields[0]} ${field.slice(0, 80)}`);
      // The dataset writes a few characters as entities: escaped twice they would show as AT&amp;T and &gt;.
      if (/&amp;(?:amp|lt|gt|quot|#39);/.test(field)) leftover.push(`${notetype.name} ${note.fields[0]} ${field.match(/.{0,20}&amp;\w+;.{0,20}/)?.[0]}`);
      const withoutSvg = field.replace(/<svg[\s\S]*?<\/svg>/g, '');
      for (const found of withoutSvg.match(/<[^<>]*>/g) ?? []) {
        if (!tag.test(found)) unsafe.push(`${notetype.name} ${note.fields[0]} ${found}`);
        tag.lastIndex = 0;
      }
      const plain = withoutSvg.replace(/<\/?(?:b|em|i|span|div)(?:\s[^<>]*)?>/gi, '');
      if (/[<>]/.test(plain)) unsafe.push(`${notetype.name} ${note.fields[0]} ${plain.match(/.{0,20}[<>].{0,20}/)?.[0]}`);
    }
  }
  expect(leftover.slice(0, 5)).toEqual([]);
  expect(unsafe.slice(0, 5)).toEqual([]);
  expect(noteOf('Kioku WaniKani Word', '電波').fields.join(' ')).toContain('AT&amp;T');
  expect(noteOf('Kioku WaniKani Word', '皆様').fields.join(' ')).toContain('everyone &gt; you');
  expect(noteOf('Kioku WaniKani Word', '乾かす').fields.join(' ')).toContain('drying this %&amp;$# thing');
});

it('keeps every svg of the course safe and every style name of a drawing to itself', () => {
  const drawings: [string, string][] = [];
  for (const note of notesOf('Kioku WaniKani Radical')) if (note.fields[0].startsWith('<svg')) drawings.push([`sign ${note.fields[0].slice(0, 24)}`, note.fields[0]]);
  for (const [key, [, svg]] of Object.entries(mnemonics)) drawings.push([`mnemonic ${key}`, svg]);
  expect(drawings).toHaveLength(18 + 249);
  for (const [what, svg] of drawings) {
    expect([what, UNSAFE_SVG.test(svg)]).toEqual([what, false]);
    expect([what, ONE_SVG.test(svg)]).toEqual([what, true]);
  }
  // The 249 drawings of the radicals: ids, classes and keyframes carry the id of their subject.
  for (const [key, [, svg]] of Object.entries(mnemonics)) {
    const prefix = `wk${key}-`;
    const names = [
      ...[...svg.matchAll(/\bid=(["'])([^"']+)\1/g)].map((match) => match[2]),
      ...[...svg.matchAll(/\bclass=(["'])([^"']*)\1/g)].flatMap((match) => match[2].split(/\s+/).filter(Boolean)),
      ...[...svg.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]),
    ];
    expect([key, names.length > 0, names.filter((name) => !name.startsWith(prefix))]).toEqual([key, true, []]);
    // Nothing generic of the dataset is left behind for the rest of the page to match.
    expect([key, /\b(?:id|class)=["'](?:highlight|artwork|rotate|fade-in|frame_1|halftone|opacity-25|cls-1|Layer_6)\b/.test(svg)]).toEqual([key, false]);
    expect([key, /@keyframes\s+(?:rotate|fade-in|fade-out|fade-in-out|toggle)\b/.test(svg)]).toEqual([key, false]);
  }
  // Three drawings of the dataset are animated, each on a name of its own.
  const animated = Object.keys(mnemonics).filter((key) => /@keyframes/.test(mnemonics[key][1])).sort();
  expect(animated).toEqual(['39', '4', '8821']);
  for (const key of animated) expect(mnemonics[key][1]).toMatch(new RegExp(`animation: [^;]*wk${key}-[a-z-]+;`));
  // The 18 sign drawings are scoped the same way: every id and class carries its subject id, and every url(#…) points at it.
  const signs = notesOf('Kioku WaniKani Radical').filter((note) => note.fields[0].startsWith('<svg'));
  expect(signs).toHaveLength(18);
  for (const note of signs) {
    const key = note.guid.replace(/^kioku-wanikani-/, '');
    const svg = note.fields[0];
    const prefix = `wk${key}-`;
    const names = [
      ...[...svg.matchAll(/\bid=(["'])([^"']+)\1/g)].map((match) => match[2]),
      ...[...svg.matchAll(/\bclass=(["'])([^"']*)\1/g)].flatMap((match) => match[2].split(/\s+/).filter(Boolean)),
      ...[...svg.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]),
    ];
    expect([key, names.length > 0, names.filter((name) => !name.startsWith(prefix))]).toEqual([key, true, []]);
    for (const ref of svg.matchAll(/(?:url\(["']?#)([^)"']+)/g)) expect([key, ref[1].startsWith(prefix)]).toEqual([key, true]);
  }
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

it('accepts every meaning and reading it teaches when it is typed', () => {
  const wrong: string[] = [];
  let checked = 0;
  for (const note of notes) {
    const notetype = typeOf(note.notetypeId);
    for (const template of notetype.templates) {
      const accepted = acceptedAnswers(notetype, note.fields, template.ord);
      const typed = /\{\{type:([^{}]+)\}\}/.exec(template.front)![1];
      // Punctuation alone, such as the `?` of 哉, cannot be typed: normalizing drops it.
      const pieces = splitAnswers(note.fields[notetype.fields.indexOf(typed)]).filter((piece) => /[\p{L}\p{N}]/u.test(piece));
      for (const piece of pieces) {
        checked++;
        if (!isAccepted(piece, accepted)) wrong.push(`${notetype.name} ${note.fields[0]} ${template.name} ${JSON.stringify(piece)} => ${JSON.stringify(accepted)}`);
      }
      // The back of the card shows the primary answers joined with '; '; typing that text as shown counts too.
      const displayed = note.fields[notetype.fields.indexOf(`${typed} to learn`)];
      if (displayed) {
        checked++;
        if (!isAccepted(displayed, accepted)) wrong.push(`${notetype.name} ${note.fields[0]} ${template.name} shown ${JSON.stringify(displayed)} => ${JSON.stringify(accepted)}`);
      }
      if (isAccepted('zzz', accepted)) wrong.push(`${notetype.name} ${note.fields[0]} ${template.name} accepts zzz`);
    }
  }
  expect([wrong.slice(0, 10), checked]).toEqual([[], checked]);
  expect(checked).toBeGreaterThan(25_000);
});

it('accepts the primary Meaning to learn and Reading to learn text exactly as the card shows it', () => {
  const shown: [string, string, string][] = [
    ['～台', 'Meaning', 'counter for vehicles; machines'],
    ['そば', 'Meaning', 'near, close, beside'],
    ['そう; そうです', 'Meaning', 'yes; appears, to be the case'],
    ['かける', 'Meaning', 'to dial/call (e.g., phone)'],
    ['いらっしゃる', 'Meaning', 'honorific expression for いく, くる, and いる'],
    ['そうして; そして', 'Meaning', 'and; like that'],
    ['それから', 'Meaning', 'and then; after that'],
    ['それでは', 'Meaning', 'in that situation; well then...'],
    ['つまらない', 'Meaning', 'boring, dull'],
    ['～だけ', 'Meaning', 'only ~; just ~; as ~'],
    ['ガソリンスタンド', 'Meaning', 'gas station; service station'],
    ['～(に) ついて', 'Meaning', 'about; concerning'],
    ['真中', 'Meaning', 'middle; center'],
    ['けれど; けれども', 'Meaning', 'but; although'],
    ['もうすぐ', 'Meaning', 'very soon; in a few moments; in a few days'],
  ];
  for (const [word, asked, text] of shown) {
    const note = notes.find((candidate) => candidate.fields[0] === word && typeOf(candidate.notetypeId).name.startsWith('Kioku WaniKani') && !typeOf(candidate.notetypeId).name.includes('Kanji') && !typeOf(candidate.notetypeId).name.includes('Radical'))!;
    const notetype = typeOf(note.notetypeId);
    const ord = notetype.templates.findIndex((template) => template.name === asked);
    expect([word, note.fields[notetype.fields.indexOf(`${asked} to learn`)]]).toEqual([word, text]);
    expect([word, renderCard(notetype, note.fields, ord).back.html.includes(text)]).toEqual([word, true]);
    expect([word, isAccepted(text, acceptedAnswers(notetype, note.fields, ord))]).toEqual([word, true]);
  }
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
  // The recordings of Tofugu and WaniKani are used where the word and its reading match one of them.
  // 386 is how many match today: scripts/make_word_sounds.py writes them into src/data/wordSounds.ts and assets/words/.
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
  // A WaniKani radical is recognition only: its lesson never asks for writing. So do words and kana words.
  for (const name of ['Kioku WaniKani Radical', 'Kioku WaniKani Word', 'Kioku WaniKani Kana Word']) {
    const type = notetypes.find((notetype) => notetype.name === name)!;
    expect(newSignOf({ notetype: type, fields: notesOf(name)[0].fields, ord: 0 })).toBeUndefined();
  }
  expect(newSignOf({ notetype: typeOf(noteOf('Kioku WaniKani Radical', '一').notetypeId), fields: noteOf('Kioku WaniKani Radical', '一').fields, ord: 0 })).toBeUndefined();
});

it('shows the WaniKani mnemonic illustration of a radical on the meaning card between the meaning and its story', () => {
  const radical = noteOf('Kioku WaniKani Radical', '一');
  const radicalType = typeOf(radical.notetypeId);
  expect(radicalType.css).toContain('.mnemonic { width: min(70vw, 220px); aspect-ratio: 1;');
  expect(radicalType.css).toContain('background: #fff;');
  expect(radicalType.css).toContain('.mnemonic svg { display: block; width: 100%; height: 100%; }');
  // The three animated drawings of the dataset stop when the reader asks for less motion.
  expect(radicalType.css).toContain('@media (prefers-reduced-motion: reduce) { .mnemonic svg * { animation: none !important; } }');

  // The drawings stay out of the notes: the field holds the key of the subject only (2.8 MB of drawings are not in the database).
  const withPicture = notesOf('Kioku WaniKani Radical').filter((note) => mnemonicKey({ notetype: radicalType, fields: note.fields }) !== '');
  expect(withPicture).toHaveLength(249);
  for (const note of withPicture) {
    expect(mnemonics[mnemonicKey({ notetype: radicalType, fields: note.fields })]).toBeDefined();
    expect(showsMnemonic({ isCourse: true, notetype: radicalType, fields: note.fields, ord: 0 })).toBe(true);
    expect(showsMnemonic({ isCourse: true, notetype: radicalType, fields: note.fields, ord: 1 })).toBe(false);
    expect(showsMnemonic({ isCourse: false, notetype: radicalType, fields: note.fields, ord: 0 })).toBe(false);
  }
  for (const note of notes) expect(note.fields.some((field) => /<svg[\s\S]*class="mnemonic"|class="mnemonic"/.test(field))).toBe(false);

  expect(radical.fields[5]).toBe('1');
  const { front, back } = renderCard(radicalType, radical.fields, 0);
  // Nothing of the illustration before the answer: no picture on the question, and no emoji strip anywhere.
  expect(front.html).not.toContain('mnemonic');
  expect(front.html).not.toContain('<svg');
  expect(back.html).not.toContain('mnemonic');
  expect(back.html).not.toContain('aria-hidden="true"');
  // Shown, the card adds the illustration of its subject: the reader hears what it shows.
  const shown = withMnemonic(back.html, mnemonicOf(radical.fields[5])!);
  const plate = /<div class="mnemonic" role="img" aria-label="([^"]*)">(<svg[\s\S]*<\/svg>)<\/div>/.exec(shown);
  expect(plate?.[1]).toBe('The surface of the ground, corresponding to the horizontal line of the radical.');
  expect(plate?.[2]).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1420 1420">');
  expect(plate?.[2]).toContain('id="wk1-highlight"');
  expect(plate?.[2]).toContain('</svg>');
  // Meaning, then the illustration, then the story.
  expect(shown.indexOf('class="main"')).toBeLessThan(shown.indexOf('class="mnemonic"'));
  expect(shown.indexOf('class="mnemonic"')).toBeLessThan(shown.indexOf('class="story"'));
  expect(shown).toContain('<b>ground</b>');
  expect(shown).not.toContain('aria-hidden="true"');
});

it('shows no picture and no emoji strip for a radical that has no illustration', () => {
  const radicalType = typeOf(noteOf('Kioku WaniKani Radical', 'ラ').notetypeId);
  const plain = notesOf('Kioku WaniKani Radical').filter((note) => note.fields[5] === '');
  expect(plain).toHaveLength(503 - 249);
  // The 18 radicals that have a drawing instead of a character have no mnemonic illustration either.
  for (const note of notesOf('Kioku WaniKani Radical').filter((candidate) => candidate.fields[0].startsWith('<svg'))) expect(note.fields[5]).toBe('');
  const radical = noteOf('Kioku WaniKani Radical', 'ラ');
  expect(radical.fields[5]).toBe('');
  expect(showsMnemonic({ isCourse: true, notetype: radicalType, fields: radical.fields, ord: 0 })).toBe(false);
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
      const drawn = renderCard(type, note.fields, template.ord);
      for (const html of [drawn.front.html, drawn.back.html]) {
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
  // A part of the kanji course has its picture on its one card; the kana course has none.
  const partType = kanjiCourseContent.notetypes.find((notetype) => notetype.name === 'Kioku Kanji Part')!;
  const partNote = kanjiCourseContent.notes.find((note) => note.notetypeId === partType.id && cardKanjiPicture(partType, note.fields, 0))!;
  expect(partNote).toBeDefined();
  expect(cardKanjiPicture(partType, partNote.fields, 0)).toBeDefined();
  expect(cardKanjiPicture(partType, partNote.fields, 1)).toBeUndefined();
  const kanaContent = kanaCourse().collection;
  const kanaType = kanaContent.notetypes.find((notetype) => notetype.name === 'Kioku Kana')!;
  const kanaNote = kanaContent.notes.find((note) => note.notetypeId === kanaType.id)!;
  expect(cardKanjiPicture(kanaType, kanaNote.fields, 0)).toBeUndefined();
});

const dataset = join(homedir(), 'src', 'wanikani-data');
/** Without the dataset there is nothing to build from; jest names the test as skipped. */
const maybeIt = existsSync(dataset) ? it : it.skip;

maybeIt('generates the same files from the dataset every time, and leaves no stale one behind', () => {
  const script = join(ROOT, 'scripts/build-wanikani.mjs');
  const out = mkdtempSync(join(tmpdir(), 'kioku-wanikani-'));
  /** The same hash and the names of the files that differ, so a failure says which one. */
  const differences = (a: string, b: string) => {
    const files = new Set([...readdirSync(a), ...readdirSync(b)]);
    return [...files].sort().filter((file) => {
      const left = join(a, file);
      const right = join(b, file);
      return !existsSync(left) || !existsSync(right) || !readFileSync(left).equals(readFileSync(right));
    });
  };
  try {
    // A file of an older, longer dataset must go; the build writes into OUT and nowhere else.
    writeFileSync(join(out, 'level-99.json'), '{}\n');
    execFileSync(process.execPath, [script, dataset, out]);
    expect(readdirSync(out).sort()).toEqual(['levels.data', 'mnemonics.data']);
    const first = differences(out, DATA);
    expect(first).toEqual([]);
    const digest = () => createHash('sha256').update(readdirSync(out).sort().map((file) => `${file}:${createHash('sha256').update(readFileSync(join(out, file))).digest('hex')}`).join('\n')).digest('hex');
    const written = digest();
    execFileSync(process.execPath, [script, dataset, out]);
    expect([differences(out, DATA), digest()]).toEqual([[], written]);
    // The files the app ships are the ones the dataset makes.
    expect(wanikaniCourse(readFileSync(join(out, 'levels.data'), 'utf8')).collection.notes).toHaveLength(9721);
    expect(levelsText).toContain('Do not edit.');
    expect(JSON.parse(levelsText).note).toContain('Do not edit.');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}, 120_000);

maybeIt('refuses a dataset commit that does not resolve and a folder that is not its git checkout', () => {
  const script = join(ROOT, 'scripts/build-wanikani.mjs');
  const out = mkdtempSync(join(tmpdir(), 'kioku-wanikani-'));
  const run = (folder: string, commit?: string) => {
    try {
      execFileSync(process.execPath, [script, folder, out, ...(commit ? [commit] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
      return '';
    } catch (error) {
      return String((error as { stderr?: Buffer | string }).stderr ?? '');
    }
  };
  /** A folder with the dataset files but no git checkout of its own. */
  const copyOfData = (parent: string) => {
    const folder = mkdtempSync(join(parent, 'kioku-wanikani-'));
    symlinkSync(join(dataset, 'data'), join(folder, 'data'));
    symlinkSync(join(dataset, 'assets'), join(folder, 'assets'));
    return folder;
  };
  try {
    // A well-formed hash that is not in the dataset's history is refused.
    expect(run(dataset, '0000000000000000000000000000000000000000')).toMatch(/does not resolve/);
    expect(run(dataset, 'notasha')).toMatch(/not a commit hash/);
    const head = execFileSync('git', ['-C', dataset, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    // Inside another repository the folder must not borrow its HEAD; outside any repository it is no checkout either.
    const inside = copyOfData(ROOT);
    try {
      expect(run(inside)).toMatch(/not a git checkout/);
      expect(run(inside, head)).toMatch(/not a git checkout/);
    } finally {
      rmSync(inside, { recursive: true, force: true });
    }
    const outside = copyOfData(tmpdir());
    try {
      expect(run(outside)).toMatch(/not a git checkout/);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
    // A symlink to the dataset is the dataset's own checkout, with or without its commit hash.
    const linkParent = mkdtempSync(join(tmpdir(), 'kioku-wanikani-link-'));
    const link = join(linkParent, 'dataset');
    symlinkSync(dataset, link);
    try {
      expect(run(link, head)).toBe('');
      expect(run(link)).toBe('');
    } finally {
      rmSync(linkParent, { recursive: true, force: true });
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}, 120_000);
