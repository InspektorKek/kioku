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
/** The dataset writes a few characters as HTML entities (`AT&amp;T`, `&gt;`, `&lt;3`). Only these five are read; any other entity stays literal. */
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

/**
 * What a drawing of the dataset may contain: the tags and attributes its drawings use, nothing else.
 * An allowlist, not a list of bad spellings: an HTML parser reads `<rect/onclick=…>` as an onclick,
 * so the sanitizer checks every tag and attribute instead of matching patterns.
 */
const SVG_TAGS = new Set(['svg', 'defs', 'g', 'path', 'clipPath', 'style']);
/** No href, no xlink:href, no event handler: a drawing only names shapes, strokes, fills and clips. */
const SVG_ATTRS = new Set([
  'xmlns', 'viewBox', 'id', 'd', 'style', 'class', 'data-name',
  'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray',
  'fill-rule', 'clip-rule', 'clip-path', 'opacity', 'transform', 'preserveAspectRatio',
  'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'points',
]);
/** Things that act on their own wherever they appear. */
const UNSAFE = [/<script/i, /<foreignObject/i, /<a[\s/>]/i, /\son[a-z]+\s*=/i, /@import/i, /javascript:/i, /expression\s*\(/i];

const fail = (what, key, reason) => new Error(`${what} (${key}) has ${reason}`);

/** Every attribute must be one of the allowlist, quoted, with no character reference and only local url(#id)s. */
function checkAttributes(text, what, key, ids) {
  const trimmed = text.trimEnd();
  const selfClosing = trimmed.endsWith('/');
  const body = selfClosing ? trimmed.slice(0, -1) : trimmed;
  const attribute = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
  let at = 0;
  while (at < body.length) {
    if (/\s/.test(body[at])) {
      at += 1;
      continue;
    }
    // The HTML inline-SVG tokenizer reads a `/` before an attribute name as a separator: `<rect/onclick=…>` is an onclick.
    if (body[at] === '/') throw fail(what, key, '/ before an attribute');
    attribute.lastIndex = at;
    const match = attribute.exec(body);
    if (!match) throw fail(what, key, `an attribute it may not have: ${body.slice(at, at + 30).trim()}`);
    const [, name, double, single] = match;
    if (!SVG_ATTRS.has(name)) throw fail(what, key, `attribute ${name}`);
    const value = double ?? single ?? '';
    // A character reference such as &#106; could spell a name that no check ever sees.
    if (value.includes('&')) throw fail(what, key, `an entity in ${name}`);
    // A backslash is a CSS escape and /* a CSS comment: either can hide a url() from every check.
    if (value.includes('\\')) throw fail(what, key, `an escape in ${name}`);
    if (value.includes('/*')) throw fail(what, key, `a comment in ${name}`);
    if (name === 'style') checkCss(value, what, key, ids);
    checkUrls(value, what, key, ids);
    at = attribute.lastIndex;
  }
}

/** A url() in a drawing names a clip of the drawing itself, never another document or a script. CSS reads url() in any case. */
function checkUrls(text, what, key, ids) {
  if (/image-set\s*\(/i.test(text)) throw fail(what, key, 'an image-set() in its style');
  for (const url of text.matchAll(/url\(\s*(['"]?)([^)]*?)\1\s*\)/gi)) {
    if (!/^#[A-Za-z_][\w-]*$/.test(url[2]) || !ids.has(url[2].slice(1))) throw fail(what, key, `url(${url[2]})`);
  }
}

/** A style element or attribute must not import, escape, comment out, or load anything from outside. */
function checkCss(css, what, key, ids) {
  if (/[<&\\]/.test(css)) throw fail(what, key, 'markup or escapes in its style');
  if (css.includes('/*')) throw fail(what, key, 'a comment in its style');
  if (/["']\s*(?:https?:|\/\/)/i.test(css)) throw fail(what, key, 'a remote address in its style');
  checkUrls(css, what, key, ids);
}

/** Refuses any tag or attribute outside the allowlist, and any text or markup left between tags. */
function checkSvg(svg, what, key, ids) {
  for (const unsafe of UNSAFE) {
    if (unsafe.test(svg)) throw fail(what, key, unsafe.source);
  }
  const masked = svg.replace(/(<style\b)((?:"[^"]*"|'[^']*'|[^>"'])*)(>)([\s\S]*?)(<\/style>)/gi, (whole, open, attrs, gt, css, close) => {
    checkAttributes(attrs, what, key, ids);
    checkCss(css, what, key, ids);
    return `${open}${attrs}${gt}${close}`;
  });
  const tag = /<(\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let rest = '';
  let last = 0;
  for (const match of masked.matchAll(tag)) {
    rest += masked.slice(last, match.index);
    last = (match.index ?? 0) + match[0].length;
    const [, closing, name, attrs] = match;
    if (!SVG_TAGS.has(name)) throw fail(what, key, `tag ${name}`);
    if (closing) {
      if (attrs.trim() !== '') throw fail(what, key, 'attributes on a closing tag');
    } else {
      checkAttributes(attrs, what, key, ids);
    }
  }
  rest += masked.slice(last);
  // The dataset has no text nodes; anything left between tags could hide markup or an entity.
  if (rest.trim() !== '') throw fail(what, key, 'text between its tags');
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** True when a CSS body holds a brace outside quoted strings: a quoted brace is text, not a nested rule. */
function hasUnquotedBrace(body) {
  let quote = '';
  for (let at = 0; at < body.length; at += 1) {
    const char = body[at];
    if (quote) {
      if (char === '\\') at += 1;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '{') {
      return true;
    }
  }
  return false;
}
/** A compound selector of a drawing: one or more ids or classes, no tag, universal, attribute or pseudo selector. */
const COMPOUND = /^(?:[.#][A-Za-z_][\w-]*)+$/;
/** A selector of a drawing may only name ids and classes joined by combinators. */
function checkSelector(selector, what, key) {
  for (const part of selector.split(',')) {
    const trimmed = part.trim();
    if (trimmed === '' || /^[>+~]|[>+~]$/.test(trimmed)) throw fail(what, key, `a selector it may not have: ${selector.trim().slice(0, 30)}`);
    for (const token of trimmed.split(/\s*[>+~]\s*|\s+/)) {
      if (!COMPOUND.test(token)) throw fail(what, key, `a selector it may not have: ${selector.trim().slice(0, 30)}`);
    }
  }
}

/**
 * A `<style>` of a drawing reaches the whole document, so every name it uses carries the subject it belongs to.
 * Only selectors are rewritten: hex colours, strings and url(...) values in declarations stay as they are.
 */
function scopeCss(css, prefix, what, key) {
  const frames = [...new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]))];
  const renameSelector = (selector) => {
    checkSelector(selector, what, key);
    return selector
      .replace(/#([A-Za-z_][\w-]*)/g, (_, name) => `#${prefix}${name}`)
      .replace(/\.([A-Za-z_][\w-]*)/g, (_, name) => `.${prefix}${name}`);
  };
  const renameValue = (value) => {
    const animated = value.replace(/(animation(?:-name)?\s*:\s*)([^;}]+)/g, (whole, lead, list) =>
      lead +
      frames.reduce((rest, name) => rest.replace(new RegExp(`(^|[\\s,])${escapeRegExp(name)}(?=$|[\\s,])`, 'g'), `$1${prefix}${name}`), list),
    );
    return animated;
  };
  const prefixFrames = (text) => text.replace(/@keyframes\s+([\w-]+)/g, (_, name) => `@keyframes ${prefix}${name}`);
  const rename = (text) => {
    let out = '';
    let at = 0;
    while (at < text.length) {
      const open = text.indexOf('{', at);
      if (open === -1) {
        out += text.slice(at);
        break;
      }
      let depth = 1;
      let end = open + 1;
      let quote = '';
      for (; end < text.length; end += 1) {
        const char = text[end];
        if (quote) {
          if (char === '\\') end += 1;
          else if (char === quote) quote = '';
        } else if (char === '"' || char === "'") {
          quote = char;
        } else if (char === '{') {
          depth += 1;
        } else if (char === '}') {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      const prelude = text.slice(at, open);
      const body = text.slice(open + 1, end);
      const trimmed = prelude.trimStart();
      if (trimmed.startsWith('@')) {
        if (!/^@(keyframes|media)\b/.test(trimmed)) throw fail(what, key, `at-rule ${trimmed.slice(0, 20)}`);
        // A keyframes body has no selectors; @media holds rules that do.
        out += renameValue(prelude) + '{' + (/^@keyframes\b/.test(trimmed) ? body : rename(body)) + '}';
      } else {
        if (hasUnquotedBrace(body)) throw fail(what, key, 'nested rules in its style');
        out += renameSelector(prelude) + '{' + renameValue(body) + '}';
      }
      at = end + 1;
    }
    return out;
  };
  return rename(prefixFrames(css));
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
  const ids = new Set([...svg.matchAll(/\bid=(["'])([^"']+)\1/g)].map((match) => match[2]));
  checkSvg(svg, what, key, ids);
  const prefix = `wk${key}-`;
  let out = svg
    .replace(/\b(id|class)=(["'])([^"']*)\2/g, (whole, name, quote, value) => `${name}=${quote}${value.split(/\s+/).map((token) => (token ? prefix + token : token)).join(' ')}${quote}`)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, open, css, close) => open + scopeCss(css, prefix, what, key) + close);
  // A drawing refers to its own ids only in url(#…) and in href="#…"; the dataset has none, but a change there must keep working.
  out = out.replace(/(url\(\s*['"]?#|(?:xlink:)?href="#)([A-Za-z_][\w-]*)/gi, (whole, lead, name) =>
    ids.has(name) ? `${lead}${prefix}${name}` : whole,
  );
  return out;
}
