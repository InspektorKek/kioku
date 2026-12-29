import { assertBackup, copyTable, InvalidBackupError, versionOf } from './backup';
import type { Database, SqlReader, SqlWriter } from './database';
import { DELETE_NOTES_WITHOUT_CARDS } from './deckRepository';
import { unusedMediaAfter } from './mediaKeys';
import { SCHEMA_VERSION } from './migrations';
import { refreshWordType, WORD_NOTETYPE } from './noteRepository';

const TABLES = ['decks', 'notetypes', 'notes', 'cards', 'reviews', 'deletions'] as const;

const SCHEDULE = [
  'suspended', 'state', 'due', 'stability', 'difficulty', 'scheduled_days', 'learning_steps', 'reps', 'lapses', 'last_review', 'changed',
];
/** Merged on their own: a mark or a pause must not bring back an older state of the card. */
const MARKS = ['flagged', 'flag_changed', 'buried_until', 'bury_changed'];
const NOTE = ['notetype_id', 'fields', 'title', 'subtitle', 'search', 'tags', 'written'];

const list = (columns: string[], table: string) => columns.map((column) => `${table}.${column}`).join(', ');
const overwrite = (columns: string[]) => columns.map((column) => `${column} = excluded.${column}`).join(', ');

/** The deck in `decks` or one below it holds a card. */
const HAS_CARDS = `EXISTS (
  SELECT 1 FROM decks d WHERE (d.id = decks.id OR substr(d.name, 1, length(decks.name) + 2) = decks.name || '::')
    AND EXISTS (SELECT 1 FROM cards c WHERE c.deck_id = d.id))`;

/**
 * Takes over what another device knows better: new notes, the later state of each card, all reviews,
 * deletions. Merging twice, or in another order, gives the same result. Settings and deck names stay.
 * Returns the media folders that nothing refers to any more.
 */
export async function mergeSnapshot(source: SqlReader, db: Database): Promise<string[]> {
  await assertBackup(source);
  if ((await versionOf(source)) !== SCHEMA_VERSION) {
    throw new InvalidBackupError('Another device has an older version of Kioku. Update the app there.');
  }
  return db.transaction(async (tx) => {
    for (const table of TABLES) {
      await tx.exec(`CREATE TEMP TABLE other_${table} AS SELECT * FROM main.${table} WHERE 0`);
      await copyTable(source, tx, table, `other_${table}`);
    }
    await tx.exec('CREATE INDEX temp.other_guid ON other_notes (guid); CREATE INDEX temp.other_type ON other_notes (notetype_id, written); CREATE INDEX temp.other_note ON other_cards (note_id)');
    const unused = await unusedMediaAfter(tx, async () => {
      await applyDeletions(tx);
      await takeContent(tx);
      await refreshWordType(tx);
      await takeProgress(tx);
    });
    for (const table of TABLES) await tx.exec(`DROP TABLE other_${table}`);
    return unused;
  });
}

async function applyDeletions(tx: SqlWriter): Promise<void> {
  await tx.exec(`
    INSERT INTO deletions (guid, ord, deleted_at) SELECT guid, ord, deleted_at FROM other_deletions WHERE true
      ON CONFLICT (guid, ord) DO UPDATE SET deleted_at = MAX(deleted_at, excluded.deleted_at);
    CREATE TEMP TABLE full_decks AS SELECT id FROM decks WHERE ${HAS_CARDS};
    DELETE FROM cards WHERE EXISTS (SELECT 1 FROM notes n JOIN deletions d ON d.guid = n.guid
      WHERE n.id = cards.note_id AND d.ord = cards.ord AND d.deleted_at >= cards.added);
    ${DELETE_NOTES_WITHOUT_CARDS};
    DELETE FROM decks WHERE id IN (SELECT id FROM full_decks) AND NOT ${HAS_CARDS};
    DROP TABLE full_decks;
    DELETE FROM other_cards WHERE EXISTS (SELECT 1 FROM other_notes n JOIN deletions d ON d.guid = n.guid
      WHERE n.id = other_cards.note_id AND d.ord = other_cards.ord AND d.deleted_at >= other_cards.added);
    DELETE FROM other_notes WHERE id NOT IN (SELECT note_id FROM other_cards);`);
}

async function takeContent(tx: SqlWriter): Promise<void> {
  await tx.exec(`
    -- The fields of a note belong to a version of its type, so the type comes with the newest notes.
    INSERT INTO notetypes SELECT t.* FROM other_notetypes t
      WHERE EXISTS (SELECT 1 FROM other_notes o WHERE o.notetype_id = t.id)
        AND (SELECT MAX(written) FROM other_notes o WHERE o.notetype_id = t.id)
          > COALESCE((SELECT MAX(written) FROM notes n WHERE n.notetype_id = t.id), -1)
      ON CONFLICT (id) DO UPDATE SET ${overwrite(['name', 'is_cloze', 'css', 'fields', 'templates'])};
    -- An import without media keeps the files that any device has. An own word without a photo has lost it on purpose.
    INSERT INTO notes (guid, media_key, ${NOTE.join(', ')}) SELECT o.guid, o.media_key, ${list(NOTE, 'o')} FROM other_notes o WHERE true
      ON CONFLICT (guid) DO UPDATE SET media_key = CASE WHEN excluded.notetype_id = ${WORD_NOTETYPE.id} THEN excluded.media_key ELSE COALESCE(excluded.media_key, notes.media_key) END, ${overwrite(NOTE)}
      WHERE excluded.written > notes.written;
    UPDATE notes SET media_key = (SELECT o.media_key FROM other_notes o WHERE o.guid = notes.guid) WHERE media_key IS NULL AND notetype_id != ${WORD_NOTETYPE.id};
    -- An older version of the app keeps the folder of a photo that was taken away.
    UPDATE notes SET media_key = NULL WHERE notetype_id = ${WORD_NOTETYPE.id} AND media_key IS NOT NULL AND COALESCE(json_extract(fields, '$[4]'), '') = '';

    CREATE TEMP TABLE new_decks AS SELECT DISTINCT od.name
      FROM other_cards oc JOIN other_notes o ON o.id = oc.note_id JOIN other_decks od ON od.id = oc.deck_id
        JOIN notes n ON n.guid = o.guid LEFT JOIN cards c ON c.note_id = n.id AND c.ord = oc.ord
      WHERE c.id IS NULL;
    -- In the order of the other device: the levels of a course open by it.
    INSERT INTO decks (name, new_per_day, course, locked, source, source_version)
      SELECT od.name, od.new_per_day, od.course, od.locked, od.source, od.source_version FROM other_decks od
      WHERE EXISTS (SELECT 1 FROM new_decks w WHERE w.name = od.name OR substr(w.name, 1, length(od.name) + 2) = od.name || '::')
      ORDER BY od.id
      ON CONFLICT (name) DO NOTHING;
    DROP TABLE new_decks;
    UPDATE decks SET locked = 0 WHERE locked = 1 AND EXISTS (SELECT 1 FROM other_decks o WHERE o.name = decks.name AND o.course = decks.course AND o.locked = 0);`);
}

async function takeProgress(tx: SqlWriter): Promise<void> {
  await tx.exec(`
    INSERT INTO cards (note_id, deck_id, ord, position, added, ${[...SCHEDULE, ...MARKS].join(', ')})
      SELECT n.id, COALESCE(c.deck_id, d.id), oc.ord, oc.position, oc.added, ${list([...SCHEDULE, ...MARKS], 'oc')}
      FROM other_cards oc JOIN other_notes o ON o.id = oc.note_id JOIN notes n ON n.guid = o.guid
        LEFT JOIN cards c ON c.note_id = n.id AND c.ord = oc.ord
        LEFT JOIN other_decks od ON od.id = oc.deck_id LEFT JOIN decks d ON d.name = od.name
      WHERE true
      ON CONFLICT (note_id, ord) DO UPDATE SET ${overwrite(SCHEDULE)} WHERE excluded.changed > cards.changed;
    CREATE TEMP TABLE other_marks AS SELECT n.id AS note_id, ${list(['ord', ...MARKS], 'oc')}
      FROM other_cards oc JOIN other_notes o ON o.id = oc.note_id JOIN notes n ON n.guid = o.guid WHERE oc.flag_changed > 0 OR oc.bury_changed > 0;
    UPDATE cards SET flagged = m.flagged, flag_changed = m.flag_changed FROM other_marks m
      WHERE m.note_id = cards.note_id AND m.ord = cards.ord AND m.flag_changed > cards.flag_changed;
    UPDATE cards SET buried_until = m.buried_until, bury_changed = m.bury_changed FROM other_marks m
      WHERE m.note_id = cards.note_id AND m.ord = cards.ord AND m.bury_changed > cards.bury_changed;
    DROP TABLE other_marks;
    UPDATE cards SET added = COALESCE((SELECT MAX(cards.added, oc.added) FROM notes n JOIN other_notes o ON o.guid = n.guid
      JOIN other_cards oc ON oc.note_id = o.id AND oc.ord = cards.ord WHERE n.id = cards.note_id), added);
    INSERT INTO reviews (card_id, rating, reviewed_at, duration, previous_state, previous)
      SELECT c.id, r.rating, r.reviewed_at, r.duration, r.previous_state, r.previous
      FROM other_reviews r JOIN other_cards oc ON oc.id = r.card_id JOIN other_notes o ON o.id = oc.note_id
        JOIN notes n ON n.guid = o.guid JOIN cards c ON c.note_id = n.id AND c.ord = oc.ord
      WHERE NOT EXISTS (SELECT 1 FROM reviews mine WHERE mine.card_id = c.id AND mine.reviewed_at = r.reviewed_at)
      ORDER BY r.reviewed_at;`);
}

/** Changes whenever there is something new to tell the other devices. */
export async function contentMark(db: SqlReader): Promise<string> {
  // The version too: after an update the others can read our copy again.
  const row = await db.first<{ mark: string }>(`
    SELECT ${SCHEMA_VERSION} || '/' || (SELECT COUNT(*) || ':' || COALESCE(MAX(written), 0) FROM notes) || '/' ||
      (SELECT COUNT(*) || ':' || COALESCE(MAX(changed), 0) || ':' || COALESCE(MAX(added), 0) || ':' || COALESCE(MAX(flag_changed), 0) || ':' || COALESCE(MAX(bury_changed), 0) FROM cards) || '/' ||
      (SELECT COUNT(*) || ':' || COALESCE(MAX(reviewed_at), 0) FROM reviews) || '/' ||
      (SELECT COUNT(*) || ':' || COALESCE(MAX(deleted_at), 0) FROM deletions) || '/' ||
      (SELECT COUNT(*) || ':' || COALESCE(SUM(locked), 0) FROM decks) AS mark`);
  return row?.mark ?? '';
}
