import { sayable } from '@/anki/answers';

interface Card {
  notetype: { fields: string[]; templates: { ord: number; name: string }[] };
  fields: readonly string[];
  ord: number;
}

/**
 * What a card of a course says with its answer.
 * - Kana: the sound of the sign.
 * - Kanji and words: the reading, and only on the card that asks for it. The card about the meaning would give it away.
 * - Parts of kanji: nothing. They have a name in English and no reading.
 */
export function courseSpeech({ notetype, fields, ord }: Card): string {
  if (notetype.fields[0] === 'Kana') return sayable(fields[0]);
  const asked = notetype.templates.find((template) => template.ord === ord)?.name;
  const reading = (fields[notetype.fields.indexOf('Reading')] ?? '').split('; ')[0] ?? '';
  return asked === 'Reading' ? sayable(reading) : '';
}
