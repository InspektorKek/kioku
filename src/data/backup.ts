import type { Database, SqlReader, SqlValue, SqlWriter } from './database';
import { unusedMediaAfter } from './mediaKeys';
import { SCHEMA_VERSION } from './migrations';
import { refreshWordType } from './noteRepository';

/** Parents first, so that every reference exists when a row arrives. */
const TABLES = ['decks', 'notetypes', 'notes', 'cards', 'reviews', 'settings'] as const;
const BATCH = 500;

export class InvalidBackupError extends Error {}

export const versionOf = async (db: SqlReader): Promise<number> =>
  (await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;

/** Throws unless `source` is a backup that this version of the app can read. */
export async function assertBackup(source: SqlReader): Promise<void> {
  const tables = new Set(
    (await source.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((table) => table.name),
  );
  if (!TABLES.every((table) => tables.has(table))) throw new InvalidBackupError('This file is not a Kioku backup.');
  if ((await versionOf(source)) > SCHEMA_VERSION) {
    throw new InvalidBackupError('This data comes from a newer version of Kioku. Update the app first.');
  }
}

/**
 * Replaces all content with the backup and returns the media folders it does not use. One transaction: a
 * failure leaves the current content untouched. With `winsFrom` the backup also replaces, in a sync, whatever
 * other devices did before that time; without it their newer progress wins, as on a phone set up from an old backup.
 */
export async function restoreBackup(source: SqlReader, db: Database, winsFrom: number | null): Promise<string[]> {
  await assertBackup(source);
  return db.transaction((tx) => unusedMediaAfter(tx, async () => {
    for (const table of [...TABLES].reverse()) await tx.run(`DELETE FROM ${table}`);
    for (const table of TABLES) await copyTable(source, tx, table, table);
    await refreshWordType(tx);
    if (winsFrom !== null) {
      await tx.run('UPDATE notes SET written = ?', [winsFrom]);
      await tx.run('UPDATE cards SET changed = ?, added = ?, flag_changed = ?, bury_changed = ?', [winsFrom, winsFrom, winsFrom, winsFrom]);
    }
  }));
}

/** Copies all rows in batches; columns that `source` does not have yet keep their defaults. */
export async function copyTable(source: SqlReader, tx: SqlWriter, table: string, target: string): Promise<void> {
  const columns = (await source.all<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`)).map((c) => c.name);
  const values = columns.map((_, i) => `json_extract(value, '$[${i}]')`).join(', ');
  for (let after = -1; ; ) {
    const rows = await source.all<Record<string, SqlValue>>(
      `SELECT rowid AS _rowid, ${columns.join(', ')} FROM ${table} WHERE rowid > ? ORDER BY rowid LIMIT ${BATCH}`,
      [after],
    );
    if (rows.length === 0) return;
    after = Number(rows.at(-1)!._rowid);
    await tx.run(`INSERT INTO ${target} (${columns.join(', ')}) SELECT ${values} FROM json_each(?)`, [
      JSON.stringify(rows.map((row) => columns.map((column) => row[column]))),
    ]);
  }
}
