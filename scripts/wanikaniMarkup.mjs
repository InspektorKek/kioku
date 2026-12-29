// WaniKani's text and drawings as the course shows them: safe card HTML and inline svg.
// Pure functions, no files: scripts/build-wanikani.mjs and the tests both use them.

/** WaniKani's markup becomes bold text; everything else is escaped. A link keeps its text and loses its address. */
const INLINE = {
  radical: ['<b>', '</b>'],
  kanji: ['<b>', '</b>'],
  vocabulary: ['<b>', '</b>'],
  reading: ['<b>', '</b>'],
  em: ['<em>', '</em>'],
  i: ['<i>', '</i>'],
  ja: ['<span lang="ja">', '</span>'],
  a: ['', ''],
};
/** Two typos in the source data. */
const ALIASES = { vocabuarly: 'vocabulary', erading: 'reading' };
/** The dataset writes a few characters as HTML entities (`AT&amp;T`, `&gt;`, `&lt;3`). */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
const decode = (text) => text.replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ENTITIES[name]);
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Text of the dataset as card HTML: the entities read once, then escaped. A raw `&`, as in `%&$#`, stays escaped. */
const text = (value) => escape(decode(value));

/** Converts WaniKani text into card HTML: known tags become safe markup, stray HTML is escaped, paragraphs kept. */
export function convert(raw) {
  if (!raw) return '';
  const source = raw.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  let out = '';
  let at = 0;
  while (at < source.length) {
    if (source[at] === '<') {
      const rest = source.slice(at);
      const open = /^<([a-z]+)(?:\s[^<>]*)?>/i.exec(rest);
      const close = /^<\/([a-z]+)[<>]?/i.exec(rest);
      const match = open ?? close;
      const rawName = match?.[1]?.toLowerCase();
      const name = rawName && (ALIASES[rawName] ?? rawName);
      if (match && name && name in INLINE) {
        out += INLINE[name][open ? 0 : 1];
        at += match[0].length;
        continue;
      }
      if (match) {
        out += text(match[0]);
        at += match[0].length;
        continue;
      }
    }
    const next = source.indexOf('<', at + 1);
    const end = next === -1 ? source.length : next;
    out += text(source.slice(at, end));
    at = end;
  }
  return out;
}

/** Things a drawing of the dataset never has: code, links and anything that acts on its own. */
const UNSAFE = [/<script/i, /<foreignObject/i, /<a[\s>]/i, /\son[a-z]+\s*=/i, /javascript:/i];

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A `<style>` of a drawing reaches the whole document, so every name it uses carries the subject it belongs to. */
function scopeCss(css, prefix, ids) {
  const frames = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]);
  let out = css.replace(/@keyframes\s+([\w-]+)/g, (_, name) => `@keyframes ${prefix}${name}`);
  out = out.replace(/(animation(?:-name)?\s*:\s*)([^;}]+)/g, (whole, lead, value) =>
    lead +
    frames.reduce((rest, name) => rest.replace(new RegExp(`(^|[\\s,])${escapeRegExp(name)}(?=$|[\\s,])`, 'g'), `$1${prefix}${name}`), value),
  );
  // A hex colour such as `#0af` or `#231f20` is not a name: only the ids of the drawing are.
  out = out.replace(/#([A-Za-z_][\w-]*)/g, (whole, name) => (ids.has(name) ? `#${prefix}${name}` : whole));
  // Class selectors, including .animate .cls-1, are never colours.
  return out.replace(/\.([A-Za-z_][\w-]*)/g, (_, name) => `.${prefix}${name}`);
}

/**
 * An svg of the dataset, inline so the app needs no file: no xml declaration, text colour as currentColor, no
 * script, and every id, class and animation name prefixed with `wk<key>-` so that two drawings never clash.
 */
export function inlineSvg(raw, what, key) {
  const svg = raw
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/var\(--color-text,\s*[^)]+\)/g, 'currentColor')
    .trim();
  if (!/^<svg[\s>](?:(?!<\/svg>)[\s\S])*<\/svg>$/.test(svg)) throw new Error(`${what} (${key}) is not one svg`);
  for (const unsafe of UNSAFE) {
    if (unsafe.test(svg)) throw new Error(`${what} (${key}) has ${unsafe.source}`);
  }
  const prefix = `wk${key}-`;
  const ids = new Set([...svg.matchAll(/\bid=(["'])([^"']+)\1/g)].map((match) => match[2]));
  let out = svg
    .replace(/\b(id|class)=(["'])([^"']*)\2/g, (whole, name, quote, value) => `${name}=${quote}${value.split(/\s+/).map((token) => (token ? prefix + token : token)).join(' ')}${quote}`)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, open, css, close) => open + scopeCss(css, prefix, ids) + close);
  // A drawing refers to its own ids only in url(#…) and in href="#…"; the dataset has none, but a change there must keep working.
  out = out.replace(/(url\(#|href="#|xlink:href="#)([A-Za-z_][\w-]*)/g, (whole, lead, name) => (ids.has(name) ? `${lead}${prefix}${name}` : whole));
  return out;
}
