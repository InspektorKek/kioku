// Makes assets/wanikani/levels.data and assets/wanikani/mnemonics.data from the wanikani-data dataset.
// Usage: node scripts/build-wanikani.mjs [folder with the dataset] [output folder] [dataset commit]
//   default dataset: ~/src/wanikani-data, default output: assets/wanikani
//   The dataset commit is read from the dataset's git checkout; pass it for a tarball.
// The data ships as two asset files, not as JavaScript modules, so the app's bundle stays small:
// levels.data is the course itself (read when the course is added) and mnemonics.data the drawings of
// the radicals (read when a card shows one).
// The output is deterministic: no timestamps and the same order every time.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { convert, inlineSvg } from './wanikaniMarkup.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATASET = resolve(process.argv[2] ?? join(homedir(), 'src', 'wanikani-data'));
const OUT = resolve(process.argv[3] ?? join(ROOT, 'assets', 'wanikani'));
/** The commit of the dataset the assets were built from, so the same data can be rebuilt. */
function datasetRevision() {
  const given = process.argv[4]?.trim();
  const notCheckout = () =>
    new Error(
      `Cannot read the commit of the dataset at ${DATASET}: it is not a git checkout. ` +
        'Pass the commit as the third argument: node scripts/build-wanikani.mjs [dataset folder] [output folder] <commit>',
    );
  const git = (args, error) => {
    try {
      return execFileSync('git', ['-C', DATASET, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    } catch {
      throw error;
    }
  };
  let top = '';
  try {
    top = git(['rev-parse', '--show-toplevel'], notCheckout());
  } catch {
    top = '';
  }
  // A dataset folder reached through a symlink is the dataset itself, so both paths are compared where they really are.
  const real = (path) => {
    try {
      return realpathSync(path);
    } catch {
      return '';
    }
  };
  // An enclosing repository is not the dataset: a folder inside another checkout must not borrow its HEAD.
  const resolvedTop = top !== '' ? real(top) : '';
  const checkout = resolvedTop !== '' && resolvedTop === real(DATASET);
  if (given) {
    if (!/^[0-9a-f]{7,40}$/i.test(given)) throw new Error(`Dataset commit ${given} is not a commit hash`);
    if (checkout) {
      return git(
        ['rev-parse', '--verify', `${given}^{commit}`],
        new Error(`Dataset commit ${given} does not resolve in the dataset at ${DATASET}`),
      );
    }
    if (top !== '') throw notCheckout();
    return given;
  }
  if (!checkout) throw notCheckout();
  return git(['rev-parse', 'HEAD'], notCheckout());
}
/** The files this script owns in OUT. Anything else there is left alone. */
const OWNED = /^(?:level-\d+\.json|levels\.ts|levels\.data|mnemonics\.data)$/;

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unique = (items) => [...new Set(items)];
const accepted = (items, flag) => items.filter((item) => item.accepted_answer !== false).map((item) => item[flag]);
const split = (items, flag) => {
  const primary = unique(accepted(items.filter((item) => item.primary), flag));
  const more = unique(accepted(items.filter((item) => !item.primary), flag)).filter((item) => !primary.includes(item));
  return { primary, more };
};

/** The 18 radicals without a character use their image from the dataset, inline so the app needs no file. */
function radicalSign(subject) {
  if (subject.characters) return escape(subject.characters);
  const path = subject.character_images?.[0];
  if (!path) throw new Error(`Radical ${subject.id} has no character and no image`);
  return inlineSvg(readFileSync(join(DATASET, path), 'utf8'), `Radical image of ${subject.id}`, subject.id);
}

/** WaniKani's own mnemonic illustration of a radical and the text that says what it shows. Not every radical has one. */
function mnemonicImage(subject) {
  const image = subject.mnemonic_image;
  if (!image) return undefined;
  const alt = (image.alt ?? '').trim();
  if (!image.src) throw new Error(`Mnemonic image of radical ${subject.id} has no file`);
  if (!alt) throw new Error(`Mnemonic image of radical ${subject.id} has no alt text`);
  return { alt, svg: inlineSvg(readFileSync(join(DATASET, image.src), 'utf8'), `Mnemonic image of radical ${subject.id}`, subject.id) };
}

function contextHtml(sentences) {
  return (sentences ?? [])
    .slice(0, 2)
    .map(({ ja, en }) => `<div class="sentence"><div class="ja">${convert(ja)}</div><div class="en">${convert(en)}</div></div>`)
    .join('');
}

/** The notes of the course keep the text only; a drawing lives in mnemonics.data, under the id of its subject. */
export function subjectRecord(subject) {
  if (!['radical', 'kanji', 'vocabulary', 'kana_vocabulary'].includes(subject.type)) throw new Error(`Unknown type ${subject.type}`);
  const meanings = split(subject.meanings, 'meaning');
  const readings = split(subject.readings ?? [], 'reading');
  const story = convert(subject.meaning_mnemonic ?? '');
  const record = { id: subject.id, type: subject.type, characters: subject.type === 'radical' ? radicalSign(subject) : escape(subject.characters ?? '') };
  record.meanings = meanings.primary;
  if (meanings.more.length > 0) record.moreMeanings = meanings.more;
  if (readings.primary.length > 0) record.readings = readings.primary;
  if (readings.more.length > 0) record.moreReadings = readings.more;
  const readingStory = convert(subject.reading_mnemonic ?? '');
  if (story) record.meaningStory = story;
  if (readingStory) record.readingStory = readingStory;
  const meaningHint = convert(subject.meaning_hint ?? '');
  const readingHint = convert(subject.reading_hint ?? '');
  if (meaningHint) record.meaningHint = meaningHint;
  if (readingHint) record.readingHint = readingHint;
  const context = contextHtml(subject.context_sentences);
  if (context) record.context = context;
  const pos = escape((subject.parts_of_speech ?? []).join(', '));
  if (pos) record.pos = pos;
  if (subject.type === 'radical') {
    const mnemonic = mnemonicImage(subject);
    if (mnemonic) record.mnemonicAlt = mnemonic.alt;
  }
  const alt = record.mnemonicAlt ? [record.mnemonicAlt] : [];
  for (const text of [record.characters, ...record.meanings, ...(record.moreMeanings ?? []), ...(record.readings ?? []), ...(record.moreReadings ?? []), story, readingStory, meaningHint, readingHint, context, pos, ...alt]) {
    if (/<\/?(?:radical|kanji|vocabulary|reading|vocabuarly|erading)\b/i.test(text)) throw new Error(`Leftover WaniKani markup in subject ${subject.id}`);
  }
  return record;
}

/** The drawings of the radicals by subject id, as [alt text, svg]. */
export function subjectMnemonics(subjects) {
  const drawings = {};
  for (const subject of subjects) {
    if (subject.type !== 'radical') continue;
    const mnemonic = mnemonicImage(subject);
    if (mnemonic) drawings[String(subject.id)] = [mnemonic.alt, mnemonic.svg];
  }
  return drawings;
}

function main() {
  const meta = JSON.parse(readFileSync(join(DATASET, 'data', 'meta.json'), 'utf8'));
  const levels = meta.levels;
  if (!Number.isInteger(levels) || levels < 1) throw new Error('meta.json has no level count');
  mkdirSync(OUT, { recursive: true });
  const counts = { radical: 0, kanji: 0, vocabulary: 0, kana_vocabulary: 0 };
  let total = 0;
  const rows = [];
  const drawings = {};
  for (let level = 1; level <= levels; level += 1) {
    const name = `level-${String(level).padStart(2, '0')}.json`;
    const file = join(DATASET, 'data', 'levels', name);
    const subjects = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(subjects)) throw new Error(`${file} is not a list`);
    for (const subject of subjects) {
      if (subject.level !== level) throw new Error(`Subject ${subject.id} is level ${subject.level} in ${name}`);
      counts[subject.type] = (counts[subject.type] ?? 0) + 1;
    }
    total += subjects.length;
    Object.assign(drawings, subjectMnemonics(subjects));
    rows.push(subjects.map((subject) => JSON.stringify(subjectRecord(subject))));
  }
  if (total !== meta.total) throw new Error(`meta.json says ${meta.total} subjects, found ${total}`);
  for (const [kind, count] of Object.entries(meta.counts ?? {})) {
    if (counts[kind] !== count) throw new Error(`meta.json says ${count} ${kind}, found ${counts[kind]}`);
  }
  const NOTE = `Generated by scripts/build-wanikani.mjs from github.com/naqerl/wanikani-data at commit ${datasetRevision()} (WaniKani data by Tofugu). Do not edit. Regenerate: node scripts/build-wanikani.mjs [path/to/wanikani-data] [output folder]`;
  const levelsText = [
    '{',
    `"note": ${JSON.stringify(NOTE)},`,
    '"levels": [',
    rows.map((subjects, i) => `{"level": ${i + 1}, "subjects": [\n${subjects.join(',\n')}\n]}`).join(',\n'),
    ']',
    '}',
  ].join('\n') + '\n';
  const mnemonicsText = '{\n' + Object.entries(drawings).map(([id, drawing]) => `${JSON.stringify(id)}: ${JSON.stringify(drawing)}`).join(',\n') + '\n}\n';
  const files = { 'levels.data': levelsText, 'mnemonics.data': mnemonicsText };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT, name), text);
  // A shorter dataset leaves no stale file behind: only what this script writes stays in OUT.
  for (const existing of readdirSync(OUT)) {
    if (OWNED.test(existing) && !(existing in files)) rmSync(join(OUT, existing));
  }
  const bytes = Object.values(files).reduce((sum, text) => sum + Buffer.byteLength(text), 0);
  console.log(`Wrote ${levels} levels, ${total} subjects (${JSON.stringify(counts)}) and ${Object.keys(drawings).length} drawings`);
  console.log(`Size: ${(Buffer.byteLength(levelsText) / 1_000_000).toFixed(2)} MB of text, ${(Buffer.byteLength(mnemonicsText) / 1_000_000).toFixed(2)} MB of drawings (${(bytes / 1_000_000).toFixed(2)} MB) in ${OUT}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
