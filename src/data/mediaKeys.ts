import type { SqlReader, SqlWriter } from './database';

/** Runs `change` and returns the media folders that nothing refers to any more. */
export async function unusedMediaAfter(tx: SqlWriter, change: () => Promise<void>): Promise<string[]> {
  const before = await mediaKeys(tx);
  await change();
  const after = new Set(await mediaKeys(tx));
  return before.filter((key) => !after.has(key));
}

export async function mediaKeys(db: SqlReader): Promise<string[]> {
  const rows = await db.all<{ key: string }>('SELECT DISTINCT media_key AS key FROM notes WHERE media_key IS NOT NULL');
  return rows.map((row) => row.key);
}
