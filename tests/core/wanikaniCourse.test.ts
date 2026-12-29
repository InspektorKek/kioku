import { acceptedAnswers, isAccepted } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { courseSpeech } from '@/courses/courseSpeech';
import { wanikaniCourse } from '@/courses/wanikani';
import { createCourseRepository } from '@/data/courseRepository';
import { createDeckRepository } from '@/data/deckRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { KNOWN_TO_UNLOCK } from '@/domain/courses';
import { createScheduler } from '@/domain/scheduler';
import { Rating } from '@/domain/types';

import { createTestDatabase } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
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
