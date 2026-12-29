import { acceptedAnswers, asksToType, japaneseWord, readingsOf } from './answers';
import type { AnkiNotetype } from './collection';

export interface WritingTask {
  signs: string[];
  meaning: string;
  /** The reading, or for a kana sign which kana to write. Empty when the card does not say. */
  detail: string;
}

const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff]/;
const KANA = /[\u3041-\u3096\u30a1-\u30fa\u30fc]/;
const MEANING = /meaning|english|translation|definition|gloss/i;
/** Fields about the word that do not say what it means. */
const ABOUT = /\bid\b|jlpt|level|lesson|type|class|part of speech|\bpos\b|romaji/i;
/** More signs make one answer too long. */
const MAX_SIGNS = 4;

/**
 * What to write from memory for this card: the kanji of its word, or the whole word when it is only kana.
 * Null when the card does not say enough to know which word is meant. `writable` keeps the signs whose strokes are known.
 */
export function writingTask(
  notetype: Pick<AnkiNotetype, 'isCloze' | 'fields' | 'templates'>,
  values: readonly string[],
  ord: number,
  writable: (text: string) => string[],
): WritingTask | null {
  if (notetype.isCloze) return null;
  const word = [...japaneseWord(values)];
  const kanji = word.filter((sign) => KANJI.test(sign));
  const wanted = kanji.length > 0 ? [...new Set(kanji)] : word.filter((sign) => KANA.test(sign));
  const signs = new Set(wanted);
  if (wanted.length === 0 || wanted.length > MAX_SIGNS || writable(wanted.join('')).length !== signs.size) return null;

  // Also what the question shows: a card from English to Japanese has the meaning there.
  const whole = { ...notetype, templates: [{ ord, name: '', front: '', back: '' }] };
  const clues = (type: typeof notetype, texts: readonly string[]) =>
    acceptedAnswers(type, texts, ord).filter((clue) => !wanted.some((sign) => clue.includes(sign)));
  const hasMeaning = notetype.fields.some((name, i) => MEANING.test(name) && values[i]);
  const about = values.map((value, i) => ((hasMeaning ? MEANING.test(notetype.fields[i]) : !ABOUT.test(notetype.fields[i])) ? value : ''));
  // The author of a deck that asks to type says which field is the answer.
  const meanings = (asksToType(notetype, ord) ? clues(notetype, values) : clues(whole, about)).filter((clue) => !KANJI.test(clue) && !KANA.test(clue));
  // Many words sound the same, so a reading alone is not enough.
  if (meanings.length === 0) return null;
  const script = /[\u30a1-\u30fa]/.test(wanted[0]) ? 'Katakana' : 'Hiragana';
  return {
    signs: wanted,
    meaning: meanings.slice(0, 3).join(', '),
    detail: kanji.length > 0 ? readingsOf(clues(whole, values)).slice(0, 2).join('、') : script,
  };
}
