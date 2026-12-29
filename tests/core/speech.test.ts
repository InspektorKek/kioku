import { existsSync, readFileSync } from 'node:fs';

import { spokenText } from '@/anki/answers';
import { renderCard } from '@/anki/render';
import { courseSpeech } from '@/courses/courseSpeech';
import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { bestVoice } from '@/features/study/voice';

const cardsOf = ({ collection }: ReturnType<typeof kanjiCourse>) =>
  collection.notes.flatMap(({ notetypeId, fields }) => {
    const notetype = collection.notetypes.find(({ id }) => id === notetypeId)!;
    return notetype.templates.map(({ ord, name }) => ({ kind: notetype.fields[0], asked: name, fields, speech: courseSpeech({ notetype, fields, ord }) }));
  });

it('says the reading only on the cards of the kanji course that ask for it', () => {
  const cards = cardsOf(kanjiCourse());
  for (const { kind, asked, fields, speech } of cards) {
    const reading = kind === 'Kanji' ? fields[2] : fields[1];
    expect([kind, asked, fields[0], speech]).toEqual([kind, asked, fields[0], asked === 'Reading' ? reading : '']);
    if (speech) expect(speech).toMatch(/^[ぁ-んァ-ヶー]+$/);
  }
  expect(new Set(cards.filter(({ speech }) => speech === '').map(({ kind, asked }) => `${kind} ${asked}`))).toEqual(new Set(['Sign Name', 'Kanji Meaning', 'Word Meaning']));
});

it('says every sign of the kana course, and never へ as a particle', () => {
  const cards = cardsOf(kanaCourse());
  expect(cards.every(({ speech }) => speech !== '')).toBe(true);
  expect(cards.find(({ fields }) => fields[0] === 'へ')?.speech).toBe('ヘ');
});

it('does not guess the reading of a lone kanji in a deck', () => {
  expect(spokenText({ fields: ['Kanji', 'Keyword'] }, ['生', 'life'])).toBe('');
  expect(spokenText({ fields: ['Kanji', 'Reading'] }, ['木', 'き'])).toBe('き');
  expect(spokenText({ fields: ['Word', 'Meaning'] }, ['犬', 'dog'])).toBe('犬');
});

it('gives a voice what the deck asks for, on its own side', () => {
  const notetype = { isCloze: false, fields: ['Word', 'Reading', 'English'], templates: [{ ord: 0, name: 'Card', front: '{{Word}}{{tts en_US voices=Apple_Samantha speed=0.8:English}}', back: '{{FrontSide}}{{tts ja_JP:kana:Reading}}{{#Word}}{{tts-voices:}}{{/Word}}' }] };
  const { front, back } = renderCard(notetype, ['日本', '日本[にほん]', '<b>Japan</b>'], 0);
  expect(front).toEqual({ html: '日本', sounds: [], spoken: [{ text: 'Japan', language: 'en-US' }] });
  expect(back).toEqual({ html: '日本', sounds: [], spoken: [{ text: 'にほん', language: 'ja-JP' }] });
});

it('prefers a natural voice', () => {
  const voice = (identifier: string, quality = 'Default', language = 'ja-JP') => ({ identifier, quality, language });
  const [robot, compact, enhanced, premium] = [voice('com.apple.eloquence.ja-JP.Eddy'), voice('com.apple.voice.compact.ja-JP.Kyoko'), voice('com.apple.voice.enhanced.ja-JP.Kyoko', 'Enhanced'), voice('com.apple.voice.premium.ja-JP.X')];
  expect(bestVoice([robot, compact], 'ja-JP')).toBe(compact.identifier);
  expect(bestVoice([robot, compact, enhanced], 'ja-JP')).toBe(enhanced.identifier);
  expect(bestVoice([compact, enhanced, premium], 'ja-JP')).toBe(premium.identifier);
  expect(bestVoice([robot], 'ja-JP')).toBeUndefined();
});

it('says nothing of a hidden cloze before the answer', () => {
  const notetype = { isCloze: true, fields: ['Text'], templates: [{ ord: 0, name: 'Cloze', front: '{{cloze:Text}}{{tts ja_JP:cloze-only:Text}}', back: '{{cloze:Text}}{{tts ja_JP:cloze-only:Text}}' }] };
  const { front, back } = renderCard(notetype, ['東京は{{c1::日本}}の{{c2::首都}}'], 0);
  expect(front.spoken).toEqual([]);
  expect(back.spoken).toEqual([{ text: '日本', language: 'ja-JP' }]);
});

it('has a file for every recording, and a word of the course with that reading', () => {
  const lines = [...readFileSync('src/data/wordSounds.ts', 'utf8').matchAll(/'(.+)\|(.+)': require\('\.\.\/\.\.\/(.+)'\)/g)];
  const words = new Set(cardsOf(kanjiCourse()).filter(({ kind }) => kind === 'Word').map(({ fields }) => `${fields[0]}|${fields[1]}`));
  expect(lines).toHaveLength(387);
  expect(lines.filter(([, word, reading, file]) => !words.has(`${word}|${reading}`) || !existsSync(file))).toEqual([]);
});
