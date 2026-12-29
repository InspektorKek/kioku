import type { AnkiNotetype } from '@/anki/collection';

import { buildCourse, type CourseContent } from './course';
import { LEVELS_1 } from './kanjiTable1';
import { LEVELS_2 } from './kanjiTable2';

const CSS = `
.asks { font-size: 15px; opacity: 0.6; }
.sign { font-size: 88px; line-height: 1.35; }
.word { font-size: 52px; line-height: 1.5; }
.main { font-size: 30px; font-weight: 600; }
.more { opacity: 0.6; }
.story { margin-top: 14px; text-align: start; }
`;

/** One question of a card: the back repeats the front without the field to type in. */
const template = (ord: number, name: string, question: string, typed: string, answer: string) => ({
  ord,
  name,
  front: `${question}{{type:${typed}}}`,
  back: `${question}<hr>${answer}`,
});

const PART: AnkiNotetype = {
  id: 3,
  name: 'Kioku Kanji Part',
  isCloze: false,
  css: CSS,
  fields: ['Sign', 'Name', 'Hint'],
  templates: [
    template(0, 'Name', '<div class="asks">Part · Name</div><div class="sign">{{Sign}}</div>', 'Name', '<div class="main">{{Name}}</div><div class="story">{{Hint}}</div>'),
  ],
};

/** `Meaning` and `Reading` are the ones to learn, `Meanings` and `Readings` hold everything that is accepted. */
const KANJI: AnkiNotetype = {
  id: 4,
  name: 'Kioku Kanji',
  isCloze: false,
  css: CSS,
  fields: ['Kanji', 'Meaning', 'Reading', 'More meanings', 'More readings', 'Meaning story', 'Reading story', 'Meanings', 'Readings'],
  templates: (['Meaning', 'Reading'] as const).map((asked, ord) =>
    template(
      ord,
      asked,
      `<div class="asks">Kanji · ${asked}</div><div class="sign">{{Kanji}}</div>`,
      `${asked}s`,
      `<div class="main">{{${asked}}}</div><div class="more">{{More ${asked.toLowerCase()}s}}</div><div class="story">{{${asked} story}}</div>`,
    ),
  ),
};

const WORD: AnkiNotetype = {
  id: 5,
  name: 'Kioku Kanji Word',
  isCloze: false,
  css: CSS,
  fields: ['Word', 'Reading', 'Meaning'],
  templates: (['Meaning', 'Reading'] as const).map((asked, ord) =>
    template(ord, asked, `<div class="asks">Word · ${asked}</div><div class="word">{{Word}}</div>`, asked, `<div class="main">{{${asked}}}</div>`),
  ),
};

/** `*part*` in a story names a part or a kanji learned before. */
const story = (text: string) => text.replace(/\*([^*]+)\*/g, '<b>$1</b>');

function note(line: string) {
  const key = line.slice(0, line.indexOf('|'));
  const [sign, ...rest] = line.slice(2).split('|');
  switch (line[0]) {
    case 'r':
      return { key, notetype: PART, fields: [sign, ...rest] };
    case 'w':
      return { key, notetype: WORD, fields: [sign, ...rest] };
    default: {
      const [meanings, readings, ...stories] = rest;
      const [[meaning, ...moreMeanings], [reading, ...moreReadings]] = [meanings, readings].map((list) => list.split('; '));
      return {
        key,
        notetype: KANJI,
        fields: [sign, meaning, reading, moreMeanings.join(', '), moreReadings.join('、'), ...stories.map(story), meanings, readings],
      };
    }
  }
}

export const kanjiCourse = (): CourseContent =>
  buildCourse(
    'kanji',
    [...LEVELS_1, ...LEVELS_2].map((table, i) => ({ name: `Level ${i + 1}`, notes: table.split('\n').map(note) })),
  );
