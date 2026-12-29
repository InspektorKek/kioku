import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { CollectionReader } from '@/anki/collection';
import { createDatabase, type Database, type SqlWriter } from '@/data/database';
import { migrate } from '@/data/migrations';

/** The same port as in the app, backed by the SQLite built into Node. */
export async function createTestDatabase(): Promise<Database> {
  const db = createEmptyDatabase();
  await migrate(db);
  return db;
}

export function createEmptyDatabase(): Database {
  const adapter = adaptNode(new DatabaseSync(':memory:'));
  return createDatabase(adapter, adapter);
}

export async function withNodeCollection<T>(
  bytes: Uint8Array,
  task: (reader: CollectionReader) => Promise<T>,
): Promise<T> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kioku-'));
  // The phone opens the database from memory, where WAL mode is not available.
  if (bytes[18] !== 1 || bytes[19] !== 1) throw new Error('unable to open database file');
  try {
    fs.writeFileSync(path.join(dir, 'c.db'), bytes);
    const db = new DatabaseSync(path.join(dir, 'c.db'), { readOnly: true });
    try {
      return await task(adaptNode(db));
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}

function adaptNode(db: DatabaseSync): SqlWriter {
  return {
    all: async <T>(sql: string, params: readonly (string | number | null)[] = []) =>
      db.prepare(sql).all(...params) as T[],
    first: async <T>(sql: string, params: readonly (string | number | null)[] = []) =>
      (db.prepare(sql).get(...params) as T | undefined) ?? null,
    run: async (sql, params = []) => {
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    exec: async (sql) => db.exec(sql),
  };
}
