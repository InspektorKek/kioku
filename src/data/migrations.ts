import type { Database, SqlWriter } from './database';

/** Append only. All of these have shipped, and a test guards their text: to change the schema, add the next one. */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE decks (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    new_per_day INTEGER NOT NULL DEFAULT 10
  );
  CREATE TABLE notetypes (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    is_cloze INTEGER NOT NULL,
    css TEXT NOT NULL,
    fields TEXT NOT NULL,
    templates TEXT NOT NULL
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY,
    guid TEXT NOT NULL UNIQUE,
    notetype_id INTEGER NOT NULL REFERENCES notetypes(id),
    fields TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    search TEXT NOT NULL,
    media_key TEXT
  );
  CREATE TABLE cards (
    id INTEGER PRIMARY KEY,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    ord INTEGER NOT NULL,
    position INTEGER NOT NULL,
    suspended INTEGER NOT NULL DEFAULT 0,
    state INTEGER NOT NULL DEFAULT 0,
    due INTEGER NOT NULL DEFAULT 0,
    stability REAL NOT NULL DEFAULT 0,
    difficulty REAL NOT NULL DEFAULT 0,
    scheduled_days INTEGER NOT NULL DEFAULT 0,
    learning_steps INTEGER NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    last_review INTEGER,
    UNIQUE (note_id, ord)
  );
  CREATE INDEX cards_queue ON cards (deck_id, suspended, state, due, position);
  CREATE TABLE reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL,
    reviewed_at INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    previous_state INTEGER NOT NULL,
    previous TEXT NOT NULL
  );
  CREATE INDEX reviews_time ON reviews (reviewed_at);
  CREATE INDEX reviews_card ON reviews (card_id);
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `,
  // A course is a deck whose levels open one after another.
  `
  ALTER TABLE decks ADD COLUMN course TEXT;
  ALTER TABLE decks ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;
  -- Where a deck came from, to look for a newer version of it.
  ALTER TABLE decks ADD COLUMN source TEXT;
  ALTER TABLE decks ADD COLUMN source_version TEXT;
  -- Between two devices the later one wins: written is the time of the last import of the text,
  -- changed of the last study, added of the import that brought the card.
  ALTER TABLE notes ADD COLUMN written INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE cards ADD COLUMN changed INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE cards ADD COLUMN added INTEGER NOT NULL DEFAULT 0;
  UPDATE cards SET changed = COALESCE(last_review, 0);
  -- Never cleaned: a card counts as deleted while it was added before its deletion.
  CREATE TABLE deletions (guid TEXT NOT NULL, ord INTEGER NOT NULL, deleted_at INTEGER NOT NULL, PRIMARY KEY (guid, ord));
  -- What this device knows about iCloud. Not a setting: it never leaves with a backup.
  CREATE TABLE sync_state (id INTEGER PRIMARY KEY CHECK (id = 1), value TEXT NOT NULL);
  `,
  // Put off until a time, and marked by the user. Both apart from `changed`: they must not replace what another device studied.
  `
  ALTER TABLE cards ADD COLUMN buried_until INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE cards ADD COLUMN bury_changed INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE cards ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE cards ADD COLUMN flag_changed INTEGER NOT NULL DEFAULT 0;
  `,
  // Separated by spaces, as in Anki.
  `
  ALTER TABLE notes ADD COLUMN tags TEXT NOT NULL DEFAULT '';
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/**
 * Brings the data of any earlier version to this one. One transaction: an app killed or out of space halfway
 * starts the next time from the untouched data. Data of a later version is left alone.
 */
export async function migrate(db: Database, migrations = MIGRATIONS): Promise<void> {
  const current = (await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (current > migrations.length) {
    throw new Error('A newer version of Kioku saved this data. Your decks are safe: update the app to open them.');
  }
  // An ordinary start must not wait for the right to write.
  if (current === migrations.length) return;
  await db.transaction(async (tx) => {
    const done = current === 1 ? await realVersion(tx) : current;
    for (const migration of migrations.slice(done)) await tx.exec(migration);
    await tx.exec(`PRAGMA user_version = ${migrations.length}`);
  });
}

/**
 * The first builds wrote their own number over a later one, so later data opened in such a build says 1.
 * What was studied there has no time of change yet.
 */
async function realVersion(tx: SqlWriter): Promise<number> {
  const has = (table: string, column: string) => tx.first(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = '${column}'`);
  if (!(await has('decks', 'course'))) return 1;
  await tx.run('UPDATE cards SET changed = MAX(changed, COALESCE(last_review, 0))');
  if (!(await has('cards', 'flagged'))) return 2;
  return (await has('notes', 'tags')) ? 4 : 3;
}
