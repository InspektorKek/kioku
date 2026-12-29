import { LEVELS_1 } from './kanjiTable1';
import { LEVELS_2 } from './kanjiTable2';

let parts: ReadonlySet<string> | undefined;
/** Signs that the kanji course teaches as a part first. */
const partSigns = () =>
  (parts ??= new Set([...LEVELS_1, ...LEVELS_2].flatMap((level) => level.split('\n')).filter((line) => line[0] === 'r').map((line) => line.slice(2, line.indexOf('|')))));

/**
 * The sign that a card of a course shows for the first time, so its lesson lets you write it. Nothing for the
 * second card of a note, for words, and for a kanji that was a part before. Note types differ by their first field.
 * The WaniKani course has no writing step for its radicals either: they are recognition only, and its copy promises
 * the writing of a sign on the kanji cards, whose first field is `Kanji`.
 */
export function newSignOf({ notetype, fields: [sign], ord }: { notetype: { name?: string; fields: string[] }; fields: string[]; ord: number }): string | undefined {
  if (ord !== 0 || [...sign].length !== 1) return undefined;
  switch (notetype.fields[0]) {
    case 'Kana':
    case 'Sign':
      return sign;
    case 'Kanji':
      // The kanji course teaches some of its signs as parts first, and writes them there. WaniKani writes every kanji.
      return notetype.name === 'Kioku Kanji' && partSigns().has(sign) ? undefined : sign;
  }
  return undefined;
}
