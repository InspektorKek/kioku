import { createHash } from 'node:crypto';

import type { Database } from '@/data/database';
import { createDeckRepository } from '@/data/deckRepository';
import { migrate, MIGRATIONS } from '@/data/migrations';

import { createEmptyDatabase, createTestDatabase } from '../support/nodeDatabase';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 28, 12);

/** A phone with an old version of the app: a studied card, a new one, a suspended one, history and settings. */
async function oldPhone(version: number): Promise<Database> {
  const db = createEmptyDatabase();
  await migrate(db, MIGRATIONS.slice(0, version));
  await db.transaction((tx) =>
    tx.exec(`
      INSERT INTO decks (id, name, new_per_day) VALUES (1, 'Kaishi 1.5k', 15), (2, 'Mine', 10);
      INSERT INTO notetypes VALUES (1, 'Word', 0, '.card {}', '["Word"]', '[]');
      INSERT INTO notes (id, guid, notetype_id, fields, title, subtitle, search, media_key) VALUES
        (1, 'a', 1, '["犬"]', '犬', 'dog', '犬 dog', 'kaishi'), (2, 'b', 1, '["猫"]', '猫', 'cat', '猫 cat', NULL);
      INSERT INTO cards (id, note_id, deck_id, ord, position, suspended, state, due, stability, difficulty, scheduled_days, reps, lapses, last_review)
        VALUES (1, 1, 1, 0, 0, 0, 2, ${NOW - DAY}, 12.5, 5.1, 9, 6, 1, ${NOW - 10 * DAY}),
               (2, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, NULL), (3, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, NULL);
      INSERT INTO reviews (card_id, rating, reviewed_at, duration, previous_state, previous)
        VALUES (1, 3, ${NOW - 10 * DAY}, 4000, 2, '{}'), (1, 1, ${NOW - 19 * DAY}, 9000, 2, '{}');
      INSERT INTO settings VALUES ('desiredRetention', '0.85');
    `),
  );
  return db;
}

const TABLES = ['decks', 'notetypes', 'notes', 'cards', 'reviews', 'settings'];
const rowsOf = (db: Database) => Promise.all(TABLES.map((table) => db.all<Record<string, unknown>>(`SELECT * FROM ${table} ORDER BY 1`)));
const versionOf = async (db: Database) => (await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version;
const schemaOf = async (db: Database) =>
  Promise.all(
    (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")).map(async ({ name }) => [
      name,
      await db.all(`SELECT name, type, "notnull", dflt_value FROM pragma_table_info('${name}') ORDER BY name`),
    ]),
  );

describe('an update of the app', () => {
  it.each(MIGRATIONS.map((_, index) => index + 1))('from data version %i keeps every row and what is due', async (version) => {
    const db = await oldPhone(version);
    const before = await rowsOf(db);
    await migrate(db);
    const after = await rowsOf(db);
    expect(after.map((rows) => rows.length)).toEqual(before.map((rows) => rows.length));
    before.forEach((rows, table) =>
      rows.forEach((row, index) => {
        // Only the marks that a migration sets on purpose may differ.
        const { changed, ...kept } = row;
        expect(after[table][index]).toMatchObject(kept);
      }),
    );
    const tree = await createDeckRepository(db).tree(NOW);
    expect(tree.map((deck) => [deck.name, deck.review, deck.newPerDay])).toEqual([['Kaishi 1.5k', 1, 15], ['Mine', 0, 10]]);
    expect(await schemaOf(db)).toEqual(await schemaOf(await createTestDatabase()));
    expect(await db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('stopped halfway changes nothing and works the next time', async () => {
    const db = await oldPhone(1);
    const before = await rowsOf(db);
    await expect(migrate(db, [...MIGRATIONS, 'DELETE FROM reviews; SELECT * FROM no_such_table;'])).rejects.toThrow();
    expect(await rowsOf(db)).toEqual(before);
    expect(await versionOf(db)).toBe(1);
    await migrate(db);
    expect(await versionOf(db)).toBe(MIGRATIONS.length);
  });

  it.each([2, 3, 4])('opens data of version %i that an old build has marked with its own number', async (version) => {
    const db = await oldPhone(version);
    await db.transaction(async (tx) => {
      await tx.exec('PRAGMA user_version = 1');
      await tx.run('UPDATE cards SET last_review = ?, reps = 7 WHERE id = 1', [NOW]);
    });
    await migrate(db);
    expect(await versionOf(db)).toBe(MIGRATIONS.length);
    expect(await db.first('SELECT reps, changed FROM cards WHERE id = 1')).toEqual({ reps: 7, changed: NOW });
  });

  it('back to an older version leaves the newer data alone', async () => {
    const db = await oldPhone(MIGRATIONS.length);
    const later = MIGRATIONS.length + 1;
    await db.transaction((tx) => tx.exec(`PRAGMA user_version = ${later}`));
    const before = await rowsOf(db);
    await expect(migrate(db)).rejects.toThrow('update the app');
    expect(await rowsOf(db)).toEqual(before);
    expect(await versionOf(db)).toBe(later);
  });
});

it('shipped migrations never change', () => {
  // A new migration adds a line here. An existing line must stay as it is: phones have already run it.
  expect(MIGRATIONS.map((sql) => createHash('sha256').update(sql).digest('hex').slice(0, 16))).toEqual(['ed77dc480eca61fb', '1d96c4855672065c', 'dd6a1ab7beaa494c', 'f3c442896a779975']);
});
