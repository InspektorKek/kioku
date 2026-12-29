import { DECK_SEPARATOR } from '@/domain/deckTree';

import type { AnkiNotetype } from './collection';
import { drawMasks, isShape } from './occlusion';

/** Text for a voice of the system. */
export interface Utterance {
  text: string;
  /** As in `ja-JP`. */
  language: string;
}

export interface RenderedSide {
  html: string;
  /** File names from `[sound:…]`, in playback order. */
  sounds: string[];
  /** What the deck's author asks a voice to say, from `{{tts ja_JP:Field}}`. */
  spoken: Utterance[];
}
export interface RenderedCard {
  front: RenderedSide;
  back: RenderedSide;
}

type Fields = Record<string, string>;

/** What a template can show besides the fields of the note. */
export interface CardInfo {
  tags: string;
  deck: string;
  notetype: string;
}

export function renderCard(
  notetype: Pick<AnkiNotetype, 'isCloze' | 'fields' | 'templates'>,
  values: readonly string[],
  ord: number,
  info?: CardInfo,
): RenderedCard {
  // A cloze note type has a single template; `ord` selects the deletion instead.
  const template = notetype.isCloze ? notetype.templates[0] : notetype.templates.find((t) => t.ord === ord);
  if (!template) return { front: { html: '', sounds: [], spoken: [] }, back: { html: '', sounds: [], spoken: [] } };

  const fields: Fields = {
    // First, so that a field of the note with the same name wins.
    ...(info && { Tags: info.tags, Deck: info.deck, Subdeck: info.deck.split(DECK_SEPARATOR).at(-1), Type: info.notetype, Card: template.name }),
    ...Object.fromEntries(notetype.fields.map((name, i) => [name, values[i] ?? ''])),
  };
  const draw = (html: string, side: Context['side']) => (notetype.isCloze ? drawMasks(html, values, ord, side) : html);
  const asked: Utterance[] = [];
  const answered: Utterance[] = [];
  const question = extractSounds(fill(template.front, fields, { ord, side: 'front', frontHtml: '', spoken: asked }));
  const front = { ...question, html: draw(question.html, 'front'), spoken: asked };
  // As in Anki, FrontSide does not bring the front's audio along. Its masks are drawn anew, for the answer.
  const back = extractSounds(draw(fill(template.back, fields, { ord, side: 'back', frontHtml: question.html, spoken: answered }), 'back'));
  return { front, back: { ...back, spoken: answered } };
}

export function plainText(html: string): string {
  return replaceClozes(html, (_, text) => (isShape(text) ? '' : text))
    .replace(/\[sound:[^\]]*\]/g, ' ')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    // An unclosed tag ends with the text; without `$` a crafted field takes seconds.
    .replace(/<(?=[a-z/!?])[^>]*(?:>|$)/gi, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Nobody listens to more, and a field can hold a whole page. */
const MAX_SPOKEN = 500;

interface Context {
  ord: number;
  side: 'front' | 'back';
  frontHtml: string;
  /** Filled on the way. */
  spoken: Utterance[];
}

function fill(template: string, fields: Fields, context: Context): string {
  return resolveSections(template.replace(/<!--[\s\S]*?-->/g, ''), fields, context).replace(
    /\{\{([^{}]+)\}\}/g,
    (_, tag: string) => resolveTag(tag.trim(), fields, context),
  );
}

/** Expands `{{#Field}}…{{/Field}}` and `{{^Field}}…{{/Field}}`, innermost last. */
function resolveSections(template: string, fields: Fields, context: Context): string {
  const section = /\{\{([#^])\s*([^{}]+?)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/;
  let result = template;
  for (let match = section.exec(result); match; match = section.exec(result)) {
    const [whole, kind, name, body] = match;
    const cloze = /^c(\d+)$/.exec(name);
    const isFilled = cloze
      ? Number(cloze[1]) === context.ord + 1
      : /<(img|audio|video)|\[sound:/i.test(fields[name] ?? '') || plainText(fields[name] ?? '') !== '';
    const replacement = isFilled === (kind === '#') ? body : '';
    result = result.slice(0, match.index) + replacement + result.slice(match.index + whole.length);
  }
  return result;
}

function resolveTag(tag: string, fields: Fields, context: Context): string {
  if (tag === 'FrontSide') return context.frontHtml;
  const parts = tag.split(':');
  const name = parts.pop() ?? '';
  // Filters apply right to left: `type:cloze:Text` runs cloze, then type.
  return parts.reduceRight((value, filter) => applyFilter(filter.trim(), value, context), fields[name] ?? '');
}

function applyFilter(filter: string, value: string, context: Context): string {
  if (filter.startsWith('tts')) {
    const language = /^tts\s+([a-z]{2,3}[_-][a-z]{2,4})\b/i.exec(filter)?.[1].replace('_', '-');
    const text = plainText(value).slice(0, MAX_SPOKEN);
    if (language && text) context.spoken.push({ text, language });
    return '';
  }
  switch (filter) {
    case 'text':
      return plainText(value);
    case 'furigana':
      return replaceReadings(value, (base, reading) => `<ruby>${base}<rt>${reading}</rt></ruby>`);
    case 'kanji':
      return replaceReadings(value, (base) => base);
    case 'kana':
      return replaceReadings(value, (_, reading) => reading);
    case 'cloze':
      return renderCloze(value, context);
    case 'cloze-only':
      return context.side === 'front' ? '' : clozeAnswers(value, context.ord).join(', ');
    case 'type':
      // The question hides the answer (the app shows its own field), the back shows it.
      return context.side === 'front' ? '' : value;
    case 'hint':
      return value ? `<details><summary>Hint</summary>${value}</details>` : '';
    default:
      return value;
  }
}

/** `日本[にほん]` becomes `にほん`; text without readings stays as it is. */
export const readingsOnly = (value: string) => replaceReadings(value, (_, reading) => reading);

/** `日本[にほん]` becomes `日本`. */
export const writtenOnly = (value: string) => replaceReadings(value, (base) => base);

/** The hidden texts of one cloze card. */
export function clozeAnswers(value: string, ord: number): string[] {
  const answers: string[] = [];
  replaceClozes(value, (number, text) => {
    if (number === ord + 1 && !isShape(text)) answers.push(text);
    return text;
  });
  return answers;
}

function replaceReadings(value: string, replace: (base: string, reading: string) => string): string {
  return value
    .replace(/&nbsp;/g, ' ')
    // The limits keep the time linear: an unlimited search froze on a long damaged field.
    .replace(/ ?([^ >[\]]{1,200})\[([^\]]{1,200})\]/g, (whole, base: string, reading: string) =>
      reading.startsWith('sound:') ? whole : replace(base, reading),
    );
}

function renderCloze(value: string, { ord, side }: Context): string {
  return replaceClozes(value, (number, text, hint) => {
    if (isShape(text)) return '';
    if (number !== ord + 1) return text;
    return `<span class="cloze">${side === 'front' ? `[${hint || '...'}]` : text}</span>`;
  });
}

/** Deletions can be nested: each pass replaces those that contain no other deletion. */
function replaceClozes(value: string, replace: (number: number, text: string, hint?: string) => string): string {
  const innermost = /\{\{c(\d+)::((?:(?!\{\{c\d+::)[\s\S])*?)(?:::((?:(?!\{\{c\d+::)[\s\S])*?))?\}\}/g;
  let result = value;
  for (let previous = ''; previous !== result; ) {
    previous = result;
    result = result.replace(innermost, (_, number: string, text: string, hint?: string) => replace(Number(number), text, hint));
  }
  return result;
}

function extractSounds(html: string): Omit<RenderedSide, 'spoken'> {
  const sounds: string[] = [];
  const cleaned = html.replace(/\[sound:([^\]]+)\]/g, (_, name: string) => {
    sounds.push(name.replace(/&amp;/g, '&'));
    return '';
  });
  return { html: escapeImageNames(cleaned), sounds };
}

/** Anki stores plain file names, but in an address `#`, `?` and a lone `%` have a meaning of their own. */
function escapeImageNames(html: string): string {
  return html.replace(/(<img\b[^>]*?\ssrc\s*=\s*)("[^"]*"|'[^']*')/gi, (whole, start: string, quoted: string) => {
    const name = quoted.slice(1, -1).replace(/&amp;/g, '&');
    if (/^[a-z][a-z\d+.-]*:/i.test(name)) return whole;
    const escaped = name.replace(/%(?![\da-f]{2})/gi, '%25').replace(/#/g, '%23').replace(/\?/g, '%3F').replace(/&/g, '%26');
    return start + quoted[0] + escaped + quoted[0];
  });
}
