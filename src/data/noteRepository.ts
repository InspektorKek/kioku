import type { AnkiCard, AnkiCollection, AnkiNotetype } from '@/anki/collection';
import { plainText } from '@/anki/render';
import { CardState, type Millis } from '@/domain/types';

import { placeholders, type Database, type SqlReader, type SqlWriter } from './database';
import { ensureDeck } from './deckRepository';
import { unusedMediaAfter } from './mediaKeys';

export interface CardListItem {
  id: number;
  title: string;
  subtitle: string;
  state: CardState;
  due: Millis;
  suspended: number;
  flagged: number;
  buriedUntil: Millis;
  isOwn: number;
}

export interface NewWord {
  word: string;
  reading: string;
  meaning: string;
  /** Where you met the word. */
  sentence?: string;
}

export type OwnWord = Required<NewWord> & { mediaKey: string | null };

export interface ImportSummary {
  added: number;
  updated: number;
  /** Name of the deck that holds the first card. An existing card stays where you keep it here. */
  deck: string;
  /** Media folders of an earlier import that nothing refers to any more. */
  unusedMedia: string[];
}

export interface ImportOptions {
  mediaKey: string | null;
  /** Take over due dates and memory from Anki instead of starting every card as new. */
  keepProgress: boolean;
}

export interface NoteRepository {
  importCollection(
    collection: AnkiCollection,
    options: ImportOptions,
    onProgress: (fraction: number) => void,
    signal?: AbortSignal,
  ): Promise<ImportSummary>;
  /** `mediaKey`: the folder that holds the word's photo, named `PHOTO`. */
  addWord(deckId: number, word: NewWord, mediaKey?: string): Promise<void>;
  /** The user's own word behind this card, or null: imported cards and courses belong to their author. */
  ownWord(cardId: number): Promise<OwnWord | null>;
  /**
   * Keeps the schedule. `mediaKey`: the folder of a new photo, null to take the photo away, nothing to leave it.
   * Returns the media folders that nothing refers to any more.
   */
  changeWord(cardId: number, word: NewWord, mediaKey?: string | null): Promise<string[]>;
  /** `tag`: only notes with this tag or one below it. */
  search(deckIds: readonly number[], query: string, limit: number, tag?: string): Promise<CardListItem[]>;
  /** All tags of these decks, each once. */
  tags(deckIds: readonly number[]): Promise<string[]>;
}

/** The file of a word's photo in its folder. */
export const PHOTO = 'photo.jpg';

const BATCH = 500;

export function createNoteRepository(db: Database): NoteRepository {
  return {
    importCollection: (collection, options, onProgress, signal) =>
      // One transaction: a cancelled or failed import leaves no half-imported deck behind.
      db.transaction((tx) => writeCollection(tx, collection, options, onProgress, signal)),

    addWord: (deckId, word, mediaKey) =>
      db.transaction(async (tx) => {
        await saveNotetype(tx, WORD_NOTETYPE);
        const guid = `kioku-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        const fields = wordFields(word, mediaKey !== undefined);
        await insertNotes(tx, [
          [guid, WORD_NOTETYPE.id, JSON.stringify(fields), word.word, word.meaning, mediaKey ?? null, searchText(fields), ''],
        ]);
        // Own words go first: you added them because you want them now.
        await tx.run(
          `INSERT INTO cards (note_id, added, deck_id, ord, position)
           SELECT id, ?, ?, 0, (SELECT COALESCE(MIN(position), 0) - 1 FROM cards WHERE deck_id = ?)
           FROM notes WHERE guid = ?`,
          [Date.now(), deckId, deckId, guid],
        );
      }),

    async ownWord(cardId) {
      const row = await ownNote(db, cardId);
      if (!row) return null;
      const [word = '', reading = '', meaning = '', sentence = ''] = JSON.parse(row.fields) as string[];
      return { word, reading, meaning, sentence, mediaKey: row.mediaKey };
    },

    changeWord: (cardId, word, mediaKey) =>
      db.transaction(async (tx) => {
        const note = await ownNote(tx, cardId);
        if (!note) throw new Error('This word no longer exists.');
        const key = mediaKey === undefined ? note.mediaKey : mediaKey;
        const fields = wordFields(word, key !== null);
        await saveNotetype(tx, WORD_NOTETYPE);
        return unusedMediaAfter(tx, async () => {
          await tx.run('UPDATE notes SET fields = ?, title = ?, subtitle = ?, media_key = ?, search = ?, written = MAX(?, written + 1) WHERE id = ?', [
            JSON.stringify(fields), word.word, word.meaning, key, searchText(fields), Date.now(), note.id,
          ]);
        });
      }),

    async tags(deckIds) {
      const rows = await db.all<{ tags: string }>(
        `SELECT DISTINCT n.tags FROM cards c JOIN notes n ON n.id = c.note_id WHERE n.tags != '' AND c.deck_id IN (${placeholders(deckIds)})`,
        deckIds,
      );
      return [...new Set(rows.flatMap((row) => row.tags.split(/\s+/)))];
    },

    search: (deckIds, query, limit, tag) =>
      db.all<CardListItem>(
        `SELECT c.id, n.title, n.subtitle, c.state, c.due, c.suspended, c.flagged, c.buried_until AS buriedUntil,
           n.notetype_id = ${WORD_NOTETYPE.id} AS isOwn
         FROM cards c JOIN notes n ON n.id = c.note_id
         WHERE c.deck_id IN (${placeholders(deckIds)})
           AND instr(n.search, ?) > 0 AND (? = '' OR instr(' ' || n.tags || ' ', ' ' || ? || ' ') > 0 OR instr(' ' || n.tags, ' ' || ? || '::') > 0)
         ORDER BY c.position, c.id LIMIT ?`,
        [...deckIds, query.toLowerCase(), tag ?? '', tag ?? '', tag ?? '', limit],
      ),
  };
}

const wordFields = ({ word, reading, meaning, sentence = '' }: NewWord, hasPhoto: boolean) => [
  word, reading, meaning, sentence, hasPhoto ? `<img src="${PHOTO}">` : '',
];

const ownNote = (db: SqlReader, cardId: number) =>
  db.first<{ id: number; fields: string; mediaKey: string | null }>(
    'SELECT n.id, n.fields, n.media_key AS mediaKey FROM cards c JOIN notes n ON n.id = c.note_id WHERE c.id = ? AND n.notetype_id = ?',
    [cardId, WORD_NOTETYPE.id],
  );

export async function writeCollection(
  tx: SqlWriter,
  collection: AnkiCollection,
  { mediaKey, keepProgress }: ImportOptions,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<ImportSummary> {
  const before = await countCards(tx);
  const newest = (await tx.first<{ id: number }>('SELECT COALESCE(MAX(id), 0) AS id FROM decks'))?.id ?? 0;
  for (const notetype of collection.notetypes) await saveNotetype(tx, notetype);
  const deckIds = new Map<number, number>();
  for (const deck of collection.decks) deckIds.set(deck.id, await ensureDeck(tx, deck.name));

  const { notes, cards } = collection;
  const now = Date.now();
  const steps = notes.length + cards.length;
  const unusedMedia = await unusedMediaAfter(tx, async () => {
    for (let i = 0; i < notes.length; i += BATCH) {
      signal?.throwIfAborted();
      await insertNotes(
        tx,
        notes.slice(i, i + BATCH).map((note) => toNoteRow(note, mediaKey)),
      );
      onProgress(Math.min(i + BATCH, notes.length) / steps);
    }
  });
  const guids = new Map(notes.map((note) => [note.id, note.guid]));
  for (let i = 0; i < cards.length; i += BATCH) {
    signal?.throwIfAborted();
    const rows = cards
      .slice(i, i + BATCH)
      .map((card, j) => [
        guids.get(card.noteId),
        deckIds.get(card.deckId),
        card.ord,
        i + j,
        ...(keepProgress ? progressColumns(card) : progressColumns({ suspended: false, schedule: null })),
        // A mark is personal, like the progress.
        keepProgress && card.flagged ? 1 : 0,
      ]);
    await tx.run(INSERT_CARDS, [now, JSON.stringify(rows)]);
    onProgress((notes.length + Math.min(i + BATCH, cards.length)) / steps);
  }
  if (keepProgress) {
    for (let i = 0; i < collection.reviews.length; i += BATCH) {
      signal?.throwIfAborted();
      const rows = collection.reviews
        .slice(i, i + BATCH)
        .map((review) => [guids.get(review.noteId), review.ord, review.rating, review.at, review.duration, review.previousState]);
      await tx.run(INSERT_REVIEWS, [JSON.stringify(rows)]);
    }
  }
  const added = (await countCards(tx)) - before;
  // A deck renamed in Anki: its cards stay in the old one here, so the new one would be empty.
  await tx.run(DELETE_EMPTY_DECKS, [newest]);
  const home = await tx.first<{ name: string }>(
    'SELECT d.name FROM notes n JOIN cards c ON c.note_id = n.id JOIN decks d ON d.id = c.deck_id WHERE n.guid = ?',
    [guids.get(cards[0].noteId) ?? ''],
  );
  signal?.throwIfAborted();
  return { added, updated: cards.length - added, deck: home?.name ?? '', unusedMedia };
}

type NoteRow = [guid: string, notetypeId: number, fields: string, title: string, subtitle: string, mediaKey: string | null, search: string, tags: string];

/** json_each inserts a whole batch in one statement: one bridge call instead of hundreds. */
const insertNotes = (tx: SqlWriter, rows: NoteRow[]) =>
  tx.run(
    `INSERT INTO notes (guid, notetype_id, fields, title, subtitle, media_key, search, tags, written)
     SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'),
            json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]'),
            json_extract(value, '$[6]'), json_extract(value, '$[7]'), ?
     FROM json_each(?) WHERE true
     ON CONFLICT (guid) DO UPDATE SET notetype_id = excluded.notetype_id, fields = excluded.fields,
       title = excluded.title, subtitle = excluded.subtitle, search = excluded.search, tags = excluded.tags,
       written = excluded.written,
       -- A deck exported without media keeps the files it already has.
       media_key = COALESCE(excluded.media_key, media_key)`,
    [Date.now(), JSON.stringify(rows)],
  );

const PROGRESS = ['suspended', 'state', 'due', 'stability', 'difficulty', 'scheduled_days', 'reps', 'lapses', 'last_review', 'changed'];

/** Its place in a row of the import, after the progress. */
const FLAG = `json_extract(value, '$[${PROGRESS.length + 4}]')`;

function progressColumns({ suspended, schedule }: Pick<AnkiCard, 'suspended' | 'schedule'>): (number | null)[] {
  const s = schedule ?? { state: CardState.New, due: 0, stability: 0, difficulty: 0, scheduledDays: 0, reps: 0, lapses: 0, lastReview: null };
  return [suspended ? 1 : 0, s.state, s.due, s.stability, s.difficulty, s.scheduledDays, s.reps, s.lapses, s.lastReview, s.lastReview ?? 0];
}

/**
 * A card studied here keeps its schedule: importing an updated deck never loses progress. Progress that is
 * taken over counts as the latest change, and `added` as a wish to have the card: both matter to a sync.
 */
const INSERT_CARDS = `
  INSERT INTO cards (note_id, added, deck_id, ord, position, ${PROGRESS.join(', ')}, flagged, flag_changed)
  SELECT n.id, ?1, ${[1, 2, 3, ...PROGRESS.map((_, i) => i + 4)].map((i) => `json_extract(value, '$[${i}]')`).join(', ')}, ${FLAG}, ${FLAG} * ?1
  FROM json_each(?2) JOIN notes n ON n.guid = json_extract(value, '$[0]') WHERE true
  ON CONFLICT (note_id, ord) DO UPDATE SET added = excluded.added,
    -- What was marked or unmarked here stays.
    flagged = CASE WHEN cards.flag_changed = 0 THEN excluded.flagged ELSE cards.flagged END,
    flag_changed = CASE WHEN cards.flag_changed = 0 THEN excluded.flag_changed ELSE cards.flag_changed END, ${PROGRESS.map(
    (column) => `${column} = CASE WHEN cards.reps = 0 AND excluded.reps > 0 THEN ${column === 'changed' ? 'MAX(excluded.changed, cards.changed + 1)' : `excluded.${column}`} ELSE cards.${column} END`,
  ).join(', ')}`;

/** Without the state before the review: an old review is never undone. */
const INSERT_REVIEWS = `
  INSERT INTO reviews (card_id, rating, reviewed_at, duration, previous_state, previous)
  SELECT c.id, ${[2, 3, 4, 5].map((i) => `json_extract(value, '$[${i}]')`).join(', ')}, '{}'
  FROM json_each(?) JOIN notes n ON n.guid = json_extract(value, '$[0]')
    JOIN cards c ON c.note_id = n.id AND c.ord = json_extract(value, '$[1]')
  WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.card_id = c.id AND r.reviewed_at = json_extract(value, '$[3]'))`;

const DELETE_EMPTY_DECKS = `
  DELETE FROM decks WHERE id > ? AND NOT EXISTS (
    SELECT 1 FROM cards c JOIN decks d ON d.id = c.deck_id
    WHERE d.id = decks.id OR substr(d.name, 1, length(decks.name) + 2) = decks.name || '::')`;

/** Lower-cased here because SQLite's lower() knows only ASCII. */
const searchText = (fields: readonly string[], tags = '') => [...fields.map(plainText), tags].join(' ').trimEnd().toLowerCase();

function toNoteRow(note: AnkiCollection['notes'][number], mediaKey: string | null): NoteRow {
  const texts = note.fields.map(plainText).filter((text) => text !== '' && !/^\d+$/.test(text));
  const [title = note.fields.some((field) => /<img\b/i.test(field)) ? 'Picture' : '—', subtitle = ''] = texts;
  return [note.guid, note.notetypeId, JSON.stringify(note.fields), title.slice(0, 200), subtitle.slice(0, 200), mediaKey, searchText(note.fields, note.tags), note.tags ?? ''];
}

const saveNotetype = (tx: SqlWriter, notetype: AnkiNotetype) =>
  tx.run(
    `INSERT INTO notetypes (id, name, is_cloze, css, fields, templates) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, is_cloze = excluded.is_cloze,
       css = excluded.css, fields = excluded.fields, templates = excluded.templates`,
    [
      notetype.id,
      notetype.name,
      notetype.isCloze ? 1 : 0,
      notetype.css,
      JSON.stringify(notetype.fields),
      JSON.stringify(notetype.templates),
    ],
  );

/** The look of own words belongs to the app: a copy from an older version, by a sync or a backup, would hide the photos. */
export async function refreshWordType(tx: SqlWriter): Promise<void> {
  if (await tx.first('SELECT 1 FROM notetypes WHERE id = ?', [WORD_NOTETYPE.id])) await saveNotetype(tx, WORD_NOTETYPE);
}

async function countCards(tx: SqlWriter): Promise<number> {
  return (await tx.first<{ count: number }>('SELECT COUNT(*) AS count FROM cards'))?.count ?? 0;
}

export const WORD_NOTETYPE: AnkiNotetype = {
  id: 1, // Anki ids are timestamps, so 1 cannot collide with an imported note type.
  name: 'Kioku Word',
  isCloze: false,
  css: '.word{font-size:48px}.reading{font-size:24px}.meaning{font-size:22px}.sentence{opacity:.7;margin-top:16px}.photo{margin-top:16px}.photo img{max-height:45vh;border-radius:12px}',
  fields: ['Word', 'Reading', 'Meaning', 'Sentence', 'Photo'],
  templates: [
    {
      ord: 0,
      name: 'Recognition',
      front: '<div class="word">{{text:Word}}</div>',
      back: '{{FrontSide}}<hr id="answer">{{#Reading}}<div class="reading">{{text:Reading}}</div>{{/Reading}}<div class="meaning">{{text:Meaning}}</div>{{#Sentence}}<div class="sentence">{{text:Sentence}}</div>{{/Sentence}}{{#Photo}}<div class="photo">{{Photo}}</div>{{/Photo}}',
    },
  ],
};
