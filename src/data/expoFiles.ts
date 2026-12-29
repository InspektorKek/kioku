import { File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';

import type { ByteSource } from '@/anki/zip';

import type { ByteSink } from './archive';
import type { SqlReader } from './database';
import { adaptExpo, FILE_NAME } from './expoDatabase';

/** Reads a file piece by piece: decks with audio do not fit in memory. */
export async function withFileSource<T>(uri: string, task: (source: ByteSource) => Promise<T>): Promise<T> {
  const file = new File(uri);
  if (!file.exists) throw new Error('The file is no longer available. Choose it again.');
  const handle = file.open();
  try {
    return await task({
      size: file.size,
      read: async (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    });
  } finally {
    handle.close();
  }
}

/** Writes a new file piece by piece. */
export async function withFileSink(file: File, task: (sink: ByteSink) => Promise<void>): Promise<void> {
  if (file.exists) file.delete();
  file.create();
  const handle = file.open();
  try {
    await task({ write: async (bytes) => void (await handle.writeBytes(bytes)) });
  } finally {
    handle.close();
  }
}

/** Opens a SQLite file from memory for the time of the task. */
export async function withExpoDatabase<T>(bytes: Uint8Array, task: (db: SqlReader) => Promise<T>): Promise<T> {
  const db = await SQLite.deserializeDatabaseAsync(bytes);
  try {
    return await task(adaptExpo(db));
  } finally {
    await db.closeAsync();
  }
}

/** A consistent copy of the app's database, also while something writes to it. */
export async function copyDatabase(file: File): Promise<void> {
  if (file.exists) file.delete();
  const source = await SQLite.openDatabaseAsync(FILE_NAME, { useNewConnection: true });
  try {
    await source.runAsync('VACUUM INTO ?', [decodeURIComponent(file.uri.replace(/^file:\/\//, ''))]);
  } finally {
    await source.closeAsync();
  }
}
