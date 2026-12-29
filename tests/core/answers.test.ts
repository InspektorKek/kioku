import { acceptedAnswers, isAccepted, kanaWhenDone, kanaWhileTyping, readingsOf, spokenText } from '@/anki/answers';
import { toSchedule } from '@/anki/progress';
import { CardState } from '@/domain/types';

const notetype = (front: string, fields: string[], isCloze = false) => ({
  isCloze,
  fields,
  templates: [{ ord: 0, name: 'Card', front, back: '' }],
});
const vocab = notetype('{{kanji:Expression}}', ['Index', 'Expression', 'Meaning']);

it('accepts the meaning and the reading, but not the word on the screen', () => {
  const accepted = acceptedAnswers(vocab, ['12', '食[た]べる', 'to eat, to live on'], 0);
  expect(accepted).toEqual(['たべる', 'to eat', 'to live on']);
  for (const typed of ['to eat', 'Eat', 'たべる', 'タベル', 'taberu']) expect(isAccepted(typed, accepted)).toBe(true);
  for (const typed of ['食べる', 'drink', '12', '']) expect(isAccepted(typed, accepted)).toBe(false);
});

it('ignores remarks, example sentences and repetitions of the question', () => {
  const kaishi = notetype('{{Word}}<div>{{Sentence}}</div>', ['Word', 'Word Reading', 'Word Meaning', 'Word Furigana', 'Sentence Meaning', 'Notes']);
  const values = ['私', 'わたし', 'I (polite, general)', '私[わたし]', 'I am Ann.', 'Can also be read あたし.'];
  expect(acceptedAnswers(kaishi, values, 0)).toEqual(['わたし', 'I']);
});

it('forgives one typo in a long word only', () => {
  expect(isAccepted('studnt', ['student'])).toBe(true);
  expect(isAccepted('stdnt', ['student'])).toBe(false);
  expect(isAccepted('cot', ['cat'])).toBe(false);
});

it.each([
  ['げんいん', ["gen'in", 'gennin', 'げんいん']],
  ['ほんや', ["hon'ya", 'honnya']],
  ['こんな', ['konna']],
  ['コーヒー', ['こーひー', 'ko-hi-', 'koohii', 'コーヒー']],
])('accepts every usual way to type %s', (right, ways) => {
  for (const typed of ways) expect([typed, isAccepted(typed, [right])]).toEqual([typed, true]);
});

it('does not forgive a wrong kana', () => {
  expect(isAccepted('びよういん', ['びょういん'])).toBe(false);
  expect(isAccepted('きねん', ['きんえん'])).toBe(false);
});

it('asks for the field that the deck names, and for the hidden part of a cloze', () => {
  const typing = notetype('{{English}} {{type:Kana}}', ['English', 'Kana', 'Note']);
  expect(acceptedAnswers(typing, ['water', 'みず', 'noun'], 0)).toEqual(['みず']);
  const cloze = notetype('{{cloze:Text}}', ['Text'], true);
  expect(acceptedAnswers(cloze, ['{{c1::私}}は{{c2::学生::who}}です'], 1)).toEqual(['学生']);
});

it('speaks the reading if there is one, and nothing without Japanese', () => {
  expect(spokenText({ fields: ['Word', 'Reading', 'Meaning'] }, ['今日', 'きょう', 'today'])).toBe('きょう');
  expect(spokenText(vocab, ['1', '食[た]べる', 'to eat'])).toBe('たべる');
  expect(spokenText(vocab, ['1', 'water', 'agua'])).toBe('');
});

describe('schedule from Anki', () => {
  const CREATED = 1_700_000_000;
  const row = { type: 2, queue: 2, due: 100, ivl: 20, factor: 2500, reps: 4, lapses: 1, data: '' };

  it('reads FSRS memory when Anki has it', () => {
    expect(toSchedule({ ...row, data: '{"s":33.5,"d":6.1,"lrt":1700000500}' }, CREATED)).toMatchObject({
      stability: 33.5,
      difficulty: 6.1,
      lastReview: 1_700_000_500_000,
    });
  });

  it('derives memory from the interval and ease otherwise', () => {
    const due = (CREATED + 100 * 86_400) * 1000;
    expect(toSchedule(row, CREATED)).toMatchObject({ state: CardState.Review, due, stability: 20, difficulty: 5, lastReview: due - 20 * 86_400_000 });
    expect(toSchedule({ ...row, factor: 1300 }, CREATED)!.difficulty).toBeGreaterThan(9);
  });

  it('understands a relearning card, whose due date is a timestamp', () => {
    expect(toSchedule({ ...row, type: 3, queue: 1, due: 1_700_000_600 }, CREATED)).toMatchObject({ state: CardState.Review, due: 1_700_000_600_000 });
  });

  it('starts a card in its first steps as new', () => {
    expect(toSchedule({ ...row, type: 1, queue: 1, due: 1_700_000_600, ivl: -600 }, CREATED)).toBeNull();
  });
});

it.each([
  ['nihon', 'にほん'],
  ['onna', 'おんな'],
  ['konnichiha', 'こんにちは'],
  ['annai', 'あんない'],
  ["kin'youbi", 'きんようび'],
  ['honn', 'ほん'],
  ['gakkou', 'がっこう'],
  ['Tokyo', 'ときょ'],
  ['ko-hi-', 'こーひー'],
])('turns %s into %s letter by letter, and also in one piece', (typed, kana) => {
  expect(kanaWhenDone([...typed].reduce((text, letter) => kanaWhileTyping(text + letter), ''))).toBe(kana);
  expect(kanaWhenDone(kanaWhileTyping(typed))).toBe(kana);
});

it('leaves alone what a Japanese keyboard writes', () => {
  for (const text of ['にほん', 'コーヒー', '日本', 'に', 'ｎ']) expect(kanaWhileTyping(text)).toBe(text);
});

it('asks for the reading only where the card has one', () => {
  const readings = readingsOf(acceptedAnswers(vocab, ['12', '日本[にほん]', 'Japan'], 0));
  expect(readings).toEqual(['にほん']);
  expect(isAccepted(kanaWhenDone('nihon'), readings)).toBe(true);
  expect(isAccepted(kanaWhenDone('Japan'), readings)).toBe(false);
  expect(readingsOf(['ka'])).toEqual([]);
});
