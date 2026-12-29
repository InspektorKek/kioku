import { File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';

import { createDatabase, type Database, type SqlWriter } from './database';
import { migrate, SCHEMA_VERSION } from './migrations';

export const FILE_NAME = 'kioku.db';

export async function openAppDatabase(): Promise<Database> {
  // busy_timeout goes first: changing the journal mode needs a lock too.
  // Two connections in WAL mode: a long import on the writer never blocks what the UI reads.
  const writer = await SQLite.openDatabaseAsync(FILE_NAME, { useNewConnection: true });
  await writer.execAsync('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const reader = await SQLite.openDatabaseAsync(FILE_NAME, { useNewConnection: true });
  await reader.execAsync('PRAGMA busy_timeout = 5000;');
  const db = createDatabase(adaptExpo(reader), adaptExpo(writer));
  await keepCopyBeforeUpgrade(writer);
  await migrate(db);
  return db;
}

/** The last data of the previous version stays next to the database, in case an upgrade turns out to be wrong. */
async function keepCopyBeforeUpgrade(db: SQLite.SQLiteDatabase): Promise<void> {
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version === 0 || version >= SCHEMA_VERSION) return;
  const path = `${db.databasePath}.before-upgrade`;
  try {
    const copy = new File(`file://${encodeURI(path)}`);
    if (copy.exists) copy.delete();
    await db.runAsync('VACUUM INTO ?', [path]);
  } catch (error) {
    // Without room for a copy the upgrade itself is still safe.
    console.warn('No copy before the upgrade', error);
  }
}

export function adaptExpo(db: SQLite.SQLiteDatabase): SqlWriter {
  return {
    all: <T>(sql: string, params: readonly SQLite.SQLiteBindValue[] = []) =>
      db.getAllAsync<T>(sql, [...params]),
    first: <T>(sql: string, params: readonly SQLite.SQLiteBindValue[] = []) =>
      db.getFirstAsync<T>(sql, [...params]),
    run: (sql, params = []) => db.runAsync(sql, [...params]),
    exec: (sql) => db.execAsync(sql),
  };
}
