import type { AnkiNotetype } from '@/anki/collection';

import { buildCourse, type CourseContent } from './course';
import { HIRAGANA, KATAKANA } from './kanaTable';

/** `Kana` is spoken, `Answers` is what may be typed, `Reading` and `Hint` are shown. */
const NOTETYPE: AnkiNotetype = {
  id: 2,
  name: 'Kioku Kana',
  isCloze: false,
  css: '.sign { font-size: 96px; line-height: 1.3; } .reading { font-size: 34px; } .hint { opacity: 0.7; margin-top: 12px; }',
  fields: ['Kana', 'Reading', 'Hint', 'Answers'],
  templates: [
    {
      ord: 0,
      name: 'Reading',
      front: '<div class="sign">{{Kana}}</div>{{type:Answers}}',
      back: '<div class="sign">{{Kana}}</div><hr><div class="reading">{{Reading}}</div><div class="hint">{{Hint}}</div>',
    },
  ],
};

export function kanaCourse(): CourseContent {
  const level = (script: string) => (table: string, i: number) => ({
    name: `${script} ${i + 1}`,
    notes: table.split('\n').map((line) => {
      const [kana, romaji, ...hint] = line.split(' ');
      const readings = romaji.split('/');
      return { key: kana, notetype: NOTETYPE, fields: [kana, readings[0], hint.join(' '), [kana, ...readings].join('; ')] };
    }),
  });
  return buildCourse('kana', [...HIRAGANA.map(level('Hiragana')), ...KATAKANA.map(level('Katakana'))]);
}
