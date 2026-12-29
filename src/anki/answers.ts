import { toHiragana, toKana as romajiToKana } from 'wanakana';

import type { AnkiNotetype } from './collection';
import { clozeAnswers, plainText, readingsOnly, writtenOnly } from './render';

type Notetype = Pick<AnkiNotetype, 'isCloze' | 'fields' | 'templates'>;

const MAX_LENGTH = 60;
/** The romaji conversion is recursive and overflows the stack on very long text. */
const MAX_TYPED = 200;
/** Fields that explain a word but do not answer the question. */
const NOT_AN_ANSWER = /sentence|example|note|hint|audio|sound|picture|image|photo|pitch|accent|frequency|index|tag|文|例/i;
const JAPANESE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff々]/;

const TYPED_FIELD = /\{\{type:(?:[^{}]*:)?([^{}:]+)\}\}/;

export const asksToType = ({ templates, isCloze }: Notetype, ord: number): boolean =>
  TYPED_FIELD.test((isCloze ? templates[0] : templates.find((template) => template.ord === ord))?.front ?? '');

/** Everything that counts as right when typed: a meaning or a reading that the question does not show. */
export function acceptedAnswers(notetype: Notetype, values: readonly string[], ord: number): string[] {
  if (notetype.isCloze) return unique(values.flatMap((value) => clozeAnswers(value, ord)).map(plainText));

  const front = notetype.templates.find((template) => template.ord === ord)?.front ?? '';
  // The deck's author named the field to type.
  const typed = TYPED_FIELD.exec(front)?.[1].trim();
  const shown = new Set([...front.matchAll(/\{\{(?![#^/])(?:[^{}]*:)?([^{}:]+)\}\}/g)].map((match) => match[1].trim()));
  const question = new Set([...shown].flatMap((name) => splitAnswers(values[notetype.fields.indexOf(name)] ?? '')));
  const answers = notetype.fields.flatMap((name, i) => {
    if (typed ? name !== typed : NOT_AN_ANSWER.test(name)) return [];
    const value = values[i] ?? '';
    const reading = readingsOnly(value);
    // The question shows the word, so only its reading is an answer.
    if (shown.has(name) && name !== typed) return reading === value ? [] : splitAnswers(reading);
    return [writtenOnly(value), reading].flatMap(splitAnswers);
  });
  // A course may show its primary answers joined on the card's back ("counter for vehicles; machines").
  // Typing that text exactly as it is shown counts, even where the display joins several answers.
  const together = typed ? notetype.fields.flatMap((name, i) => (name === `${typed} to learn` ? [plainText(values[i] ?? '')] : [])) : [];
  // A deck often repeats the word of the question in another field.
  return unique(typed ? [...answers, ...together] : answers.filter((answer) => !question.has(answer)));
}

const ONLY_KANA = /^[\u3040-\u30ff\s~〜～.]+$/;

/** The answers that say how the word sounds. Empty when the card has none, for example a kana sign: its answer is romaji. */
export const readingsOf = (accepted: readonly string[]): string[] => accepted.filter((answer) => ONLY_KANA.test(answer));

/**
 * Turns romaji into kana while it is typed: `nihon` becomes にほn, and the last n waits for the next letter.
 * The first n of `nn` is ん and the second one waits, so that `onna` gives おんな. Kana from a Japanese keyboard stays.
 */
export function kanaWhileTyping(text: string): string {
  if (text.length > MAX_TYPED || !/[a-z]/i.test(text)) return text;
  return romajiToKana(text.toLowerCase().replace(/n(?=n(?:$|[aiueoy]))/g, 'ん'), { IMEMode: true });
}

/** Nothing follows any more, so a waiting n is ん. */
export const kanaWhenDone = (text: string): string =>
  text.length > MAX_TYPED ? text : romajiToKana(text.toLowerCase().replace(/んn$/, 'ん'));

/** Forgives what does not show a lack of knowledge: case, articles, romaji and one typo in a longer word. */
export function isAccepted(typed: string, accepted: readonly string[]): boolean {
  if (typed.length > MAX_TYPED) return false;
  const answer = normalize(typed);
  if (!answer) return false;
  // `nn` before a vowel is ん on a Japanese keyboard and んな in romaji, so both readings count.
  const kana = [typed, typed.replace(/nn(?=[aiueoy])/gi, "n'")].map(toKana);
  return accepted.filter((right) => right.length <= MAX_TYPED).some((text) => {
    const right = normalize(text);
    if (JAPANESE.test(right)) return right === answer || kana.includes(toKana(text));
    return right === answer || (right.length >= 5 && isOneTypoAway(right, answer));
  });
}

/**
 * What to pronounce for a card without audio: the reading if there is one, else the first Japanese text.
 * A kanji on its own has several readings, so a voice would have to guess: then nothing.
 */
export function spokenText(notetype: Pick<AnkiNotetype, 'fields'>, values: readonly string[]): string {
  const texts = values.map((value) => plainText(readingsOnly(value).replace(/<rt>.*?<\/rt>/g, '')));
  const isReading = (_: string, i: number) => /reading|kana|furigana|よみ|読/i.test(notetype.fields[i] ?? '');
  // An English explanation with a Japanese word in it is not for a Japanese voice.
  const japanese = (text: string) => JAPANESE.test(text) && !/[a-z]{3}/i.test(text);
  const isLoneKanji = (text: string, i: number) => [...text].length === 1 && /kanji|漢字/i.test(notetype.fields[i] ?? '') && !ONLY_KANA.test(text);
  const text = texts.filter(isReading).find(japanese) ?? texts.find((value, i) => japanese(value) && !isLoneKanji(value, i)) ?? '';
  return sayable(text).slice(0, 200);
}

/** A voice reads a lone へ as the particle "e". In katakana it is always "he". */
export const sayable = (text: string): string => (text === 'へ' ? 'ヘ' : text);

/** The word a card is about: the first field with Japanese text, without its furigana. */
export function japaneseWord(values: readonly string[]): string {
  return values.map((value) => plainText(writtenOnly(value))).find((text) => JAPANESE.test(text)) ?? '';
}

/** The alternatives of an answer field, as the app reads them: split by comma, slash and semicolon, without notes in brackets. */
export function splitAnswers(value: string): string[] {
  return plainText(value.replace(/<br\s*\/?>|<\/?(div|p|li)[^>]*>/gi, ';'))
    .replace(/\([^)]*\)|（[^）]*）/g, ' ')
    .split(/[,;/、；・]/)
    .map((part) => part.trim())
    .filter((part) => part !== '' && part.length <= MAX_LENGTH && !/^\d+$/.test(part));
}

const VOWEL_ROWS = ['あかさたなはまやらわがざだばぱぁゃゎ', 'いきしちにひみりぎじぢびぴぃ', 'うくすつぬふむゆるぐずづぶぷぅゅゔ', 'えけせてねへめれげぜでべぺぇ', 'おこそとのほもよろをごぞどぼぽぉょ'];

/** Hiragana with every long vowel written out, so that `ko-hi-`, `koohii` and コーヒー are the same. */
function toKana(text: string): string {
  const typed = text.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[-‐−]/g, 'ー').replace(/[.!?。！？~〜"“”\s]/g, '');
  const kana = toHiragana(typed, { convertLongVowelMark: false }).replace(/'/g, '');
  return [...kana].reduce((done, sign) => {
    const row = sign === 'ー' ? VOWEL_ROWS.findIndex((kanas) => kanas.includes(done.at(-1) ?? ' ')) : -1;
    return done + (row < 0 ? sign : 'あいうえお'[row]);
  }, '');
}

function normalize(text: string): string {
  const plain = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.!?。！？~〜'’"“”]/g, '')
    .replace(/[-\s]+/g, ' ')
    .trim()
    .replace(/^(to|a|an|the) (?=.)/, '');
  return toHiragana(plain, { passRomaji: true });
}

function isOneTypoAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  return Math.max(a.length, b.length) - start - end <= 1;
}

const unique = (texts: string[]) => [...new Set(texts.filter((text) => text !== ''))];
