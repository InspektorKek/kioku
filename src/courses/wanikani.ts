import type { AnkiNotetype } from '@/anki/collection';

import { buildCourse, type CourseContent } from './course';
import { loadWanikaniLevels, type WanikaniSubject } from './wanikani/levels';

const CSS = `
.asks { font-size: 15px; opacity: 0.6; }
.sign { font-size: 88px; line-height: 1.35; }
.sign svg { width: 88px; height: 88px; vertical-align: middle; }
.word { font-size: 52px; line-height: 1.5; }
.main { font-size: 30px; font-weight: 600; }
.more { opacity: 0.6; }
.story { margin-top: 14px; text-align: start; white-space: pre-line; }
/* WaniKani's own mnemonic illustration: black lines on a light plate, so they show in dark mode too. */
.mnemonic { width: min(70vw, 220px); aspect-ratio: 1; margin: 16px auto 0; padding: 10px; box-sizing: border-box; border-radius: 22px; background: #e7f1fc; }
.mnemonic svg { display: block; width: 100%; height: 100%; }
.hint { margin-top: 12px; text-align: start; }
.hint summary { opacity: 0.6; }
.context { margin-top: 16px; text-align: start; font-size: 17px; }
.sentence { margin-top: 8px; }
.sentence .en { opacity: 0.65; }
`;

/** One question of a card: the back repeats the front without the field to type in. */
const template = (ord: number, name: string, question: string, typed: string, answer: string) => ({
  ord,
  name,
  front: `${question}{{type:${typed}}}`,
  back: `${question}<hr>${answer}`,
});

const RADICAL: AnkiNotetype = {
  id: 6,
  name: 'Kioku WaniKani Radical',
  isCloze: false,
  css: CSS,
  fields: ['Radical', 'Meaning', 'Meaning to learn', 'More meanings', 'Meaning story', 'Mnemonic picture'],
  templates: [
    template(
      0,
      'Meaning',
      '<div class="asks">Radical · Meaning</div><div class="sign">{{Radical}}</div>',
      'Meaning',
      // Meaning, then WaniKani's illustration, then its story. Without an illustration the field is empty.
      '<div class="main">{{Meaning to learn}}</div><div class="more">{{More meanings}}</div>{{Mnemonic picture}}<div class="story">{{Meaning story}}</div>',
    ),
  ],
};

/** `Meaning` and `Reading` hold every accepted answer, `Meaning to learn` and `Reading to learn` hold the primary ones. */
const KANJI: AnkiNotetype = {
  id: 7,
  name: 'Kioku WaniKani Kanji',
  isCloze: false,
  css: CSS,
  fields: [
    'Kanji', 'Meaning', 'Reading', 'Meaning to learn', 'Reading to learn',
    'More meanings', 'More readings', 'Meaning story', 'Reading story', 'Meaning hint', 'Reading hint',
  ],
  templates: (['Meaning', 'Reading'] as const).map((asked, ord) =>
    template(
      ord,
      asked,
      `<div class="asks">Kanji · ${asked}</div><div class="sign">{{Kanji}}</div>`,
      asked,
      `<div class="main">{{${asked} to learn}}</div><div class="more">{{More ${asked.toLowerCase()}s}}</div><div class="story">{{${asked} story}}</div>{{#${asked} hint}}<details class="hint"><summary>Hint</summary><div class="story">{{${asked} hint}}</div></details>{{/${asked} hint}}`,
    ),
  ),
};

const WORD: AnkiNotetype = {
  id: 9,
  name: 'Kioku WaniKani Word',
  isCloze: false,
  css: CSS,
  fields: [
    'Word', 'Meaning', 'Reading', 'Meaning to learn', 'Reading to learn',
    'More meanings', 'More readings', 'Meaning story', 'Reading story', 'Context', 'Part of speech',
  ],
  templates: (['Meaning', 'Reading'] as const).map((asked, ord) => {
    const extra = '{{#Context}}<div class="context">{{Context}}</div>{{/Context}}{{#Part of speech}}<div class="more">{{Part of speech}}</div>{{/Part of speech}}';
    return template(
      ord,
      asked,
      `<div class="asks">Word · ${asked}</div><div class="word">{{Word}}</div>`,
      asked,
      `<div class="main">{{${asked} to learn}}</div><div class="more">{{More ${asked.toLowerCase()}s}}</div><div class="story">{{${asked} story}}</div>${extra}`,
    );
  }),
};

/** Kana vocabulary has no reading to ask. */
const KANA_WORD: AnkiNotetype = {
  id: 8,
  name: 'Kioku WaniKani Kana Word',
  isCloze: false,
  css: CSS,
  fields: ['Word', 'Meaning', 'Meaning to learn', 'More meanings', 'Meaning story'],
  templates: [
    template(
      0,
      'Meaning',
      '<div class="asks">Word · Meaning</div><div class="word">{{Word}}</div>',
      'Meaning',
      '<div class="main">{{Meaning to learn}}</div><div class="more">{{More meanings}}</div><div class="story">{{Meaning story}}</div>',
    ),
  ],
};

const joined = (list: readonly string[] | undefined, separator: string) => (list ?? []).join(separator);
const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** WaniKani's mnemonic illustration of a radical on a light plate, with the text that says what it shows. */
const mnemonicPlate = (s: WanikaniSubject) =>
  s.mnemonicImage ? `<div class="mnemonic" role="img" aria-label="${attribute(s.mnemonicAlt ?? '')}">${s.mnemonicImage}</div>` : '';
const meaningAnswers = (s: WanikaniSubject) => joined([...(s.meanings ?? []), ...(s.moreMeanings ?? [])], '; ');
const readingAnswers = (s: WanikaniSubject) => joined([...(s.readings ?? []), ...(s.moreReadings ?? [])], '; ');

function noteOf(s: WanikaniSubject) {
  const key = String(s.id);
  const meaning = joined(s.meanings, '; ');
  const moreMeanings = joined(s.moreMeanings, ', ');
  const meaningFields = [meaningAnswers(s), meaning, moreMeanings, s.meaningStory ?? ''];
  switch (s.type) {
    case 'radical':
      return { key, notetype: RADICAL, fields: [s.characters, ...meaningFields, mnemonicPlate(s)] };
    case 'kanji':
      return {
        key,
        notetype: KANJI,
        fields: [
          s.characters, meaningAnswers(s), readingAnswers(s), meaning, joined(s.readings, '; '),
          moreMeanings, joined(s.moreReadings, ', '), s.meaningStory ?? '', s.readingStory ?? '', s.meaningHint ?? '', s.readingHint ?? '',
        ],
      };
    case 'vocabulary':
      return {
        key,
        notetype: WORD,
        fields: [
          s.characters, meaningAnswers(s), readingAnswers(s), meaning, joined(s.readings, '; '),
          moreMeanings, joined(s.moreReadings, ', '), s.meaningStory ?? '', s.readingStory ?? '', s.context ?? '', s.pos ?? '',
        ],
      };
    case 'kana_vocabulary':
      return { key, notetype: KANA_WORD, fields: [s.characters, ...meaningFields] };
  }
}

export function wanikaniCourse(): CourseContent {
  return buildCourse(
    'wanikani',
    loadWanikaniLevels().map((level) => ({ name: `Level ${level.level}`, notes: level.subjects.map(noteOf) })),
  );
}
