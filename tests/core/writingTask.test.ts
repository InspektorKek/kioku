import { writingTask } from '@/anki/writingTask';
import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { writableSigns } from '@/data/strokes';
import { Rating } from '@/domain/types';
import { ratingFor } from '@/domain/writingScore';

const notetype = (front: string, fields: string[], isCloze = false) => ({ isCloze, fields, templates: [{ ord: 0, name: 'Card', front, back: '' }] });
const FIELDS = ['Word', 'Reading', 'Meaning', 'Sentence'];
const own = notetype('{{Word}}', FIELDS);
const task = (type: typeof own, values: string[], ord = 0) => writingTask(type, values, ord, writableSigns);

it('asks for the kanji of a word by its meaning and reading', () => {
  expect(task(own, ['水', 'みず', 'water', '水を飲む'])).toEqual({ signs: ['水'], meaning: 'water', detail: 'みず' });
  expect(task(own, ['食べる', 'たべる', 'to eat', ''])).toEqual({ signs: ['食'], meaning: 'to eat', detail: 'たべる' });
  expect(task(notetype('{{Word}}', ['Word', 'Meaning']), ['日本[にほん]', 'Japan'])).toEqual({ signs: ['日', '本'], meaning: 'Japan', detail: 'にほん' });
});

it('finds the meaning also on a card from English to Japanese', () => {
  expect(task(notetype('{{Meaning}}', FIELDS), ['水', 'みず', 'water', ''])).toMatchObject({ signs: ['水'], meaning: 'water' });
});

it('asks for a word in kana as a whole and says which kana', () => {
  expect(task(own, ['いぬ', '', 'dog', ''])).toEqual({ signs: ['い', 'ぬ'], meaning: 'dog', detail: 'Hiragana' });
  expect(task(own, ['パン', '', 'bread', ''])).toMatchObject({ signs: ['パ', 'ン'], detail: 'Katakana' });
});

it('keeps long vowels and repeated kana', () => {
  expect(task(own, ['コーヒー', '', 'coffee', ''])?.signs).toEqual(['コ', 'ー', 'ヒ', 'ー']);
  expect(task(own, ['ここ', '', 'here', ''])?.signs).toEqual(['こ', 'こ']);
});

it('takes the meaning and not the details that a deck adds', () => {
  const deck = notetype('{{Expression}}', ['ID', 'JLPT', 'Type', 'Expression', 'Reading', 'Meaning']);
  expect(task(deck, ['core-001', 'N5', 'Noun', '水', 'みず', 'water'])).toEqual({ signs: ['水'], meaning: 'water', detail: 'みず' });
  expect(task(notetype('{{Word}}', ['Word', 'Romaji', 'Level']), ['水', 'mizu', 'N5'])).toBeNull();
});

it('tells the kanji of the course apart by their reading', () => {
  const { notes, notetypes } = kanjiCourse().collection;
  const types = new Map(notetypes.map((type) => [type.id, type]));
  const of = (word: string) => {
    const note = notes.find(({ fields }) => fields[0] === word && fields.length > 3) ?? notes.find(({ fields }) => fields[0] === word)!;
    return writingTask(types.get(note.notetypeId)!, note.fields, 0, writableSigns)!;
  };
  expect(of('火').detail).not.toBe('');
  expect(of('火').detail).not.toBe(of('火事').detail);
});

it('does not ask when the word cannot be known or written', () => {
  expect(task(own, ['水', 'みず', '', ''])).toBeNull();
  expect(task(own, ['ありがとう', '', 'thanks', ''])).toBeNull();
  expect(task(own, ['inu', '', 'dog', ''])).toBeNull();
  expect(task(notetype('{{cloze:Text}}', ['Text'], true), ['{{c1::水}} water'])).toBeNull();
});

it('never gives the sign away in the courses, and finds a task for almost every note', () => {
  for (const { id, collection } of [kanaCourse(), kanjiCourse()]) {
    const types = new Map(collection.notetypes.map((type) => [type.id, type]));
    const tasks = collection.notes.map(({ notetypeId, fields }) => writingTask(types.get(notetypeId)!, fields, 0, writableSigns));
    for (const found of tasks) for (const sign of found?.signs ?? []) expect(found!.meaning + found!.detail).not.toContain(sign);
    const share = tasks.filter(Boolean).length / tasks.length;
    expect([id, share > 0.8, share]).toEqual([id, true, share]);
  }
});

it('rates by the mistakes', () => {
  expect(ratingFor({ wrongStrokes: 0, helped: false })).toBe(Rating.Good);
  expect(ratingFor({ wrongStrokes: 2, helped: false })).toBe(Rating.Hard);
  expect(ratingFor({ wrongStrokes: 0, helped: true })).toBe(Rating.Again);
});
