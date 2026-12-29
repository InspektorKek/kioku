import { Decompress } from 'fzstd';

import { readProto } from './protobuf';
import { MAX_ENTRY_SIZE, readAhead, readZipDirectory, readZipEntry, ZipError, type ByteSource, type ZipEntry } from './zip';

export interface MediaFile {
  name: string;
  entry: ZipEntry;
}
export interface AnkiPackage {
  /** SQLite file with notes, cards and decks. */
  collection: Uint8Array;
  media: MediaFile[];
  readMedia(file: MediaFile): Promise<Uint8Array>;
}

export class NotAnAnkiPackageError extends Error {
  constructor() {
    super('This file is not an Anki deck. Export it from Anki as “.apkg” and try again.');
  }
}

/** Newest format first: recent exports also contain a placeholder `collection.anki2`. */
const COLLECTION_NAMES = ['collection.anki21b', 'collection.anki21', 'collection.anki2'];

export async function openPackage(file: ByteSource): Promise<AnkiPackage> {
  const source = readAhead(file);
  const entries = await readZipDirectory(source).catch((error: unknown) => {
    throw error instanceof ZipError ? new NotAnAnkiPackageError() : error;
  });
  const collectionEntry = COLLECTION_NAMES.map((name) => entries.get(name)).find(Boolean);
  if (!collectionEntry) throw new NotAnAnkiPackageError();
  const read = async (entry: ZipEntry) => unpackZstd(await readZipEntry(source, entry));

  const mediaEntry = entries.get('media');
  const names = mediaEntry ? parseMediaMap(await read(mediaEntry)) : [];
  const media = names.flatMap(([key, name]) => {
    const entry = entries.get(key);
    return entry && isSafeFileName(name) ? [{ name, entry }] : [];
  });
  return {
    collection: await read(collectionEntry),
    media,
    readMedia: (file) => read(file.entry),
  };
}

/** Media names come from an untrusted file: nothing may escape the media folder. */
export function isSafeFileName(name: string): boolean {
  // iOS counts characters, not bytes: long Japanese sentences are common names of sounds.
  return name.length > 0 && name.length <= 255 && !/[/\\\0]/.test(name) && !name.startsWith('.');
}

function parseMediaMap(bytes: Uint8Array): [key: string, name: string][] {
  if (bytes.length === 0) return [];
  if (bytes[0] === '{'.charCodeAt(0)) {
    return Object.entries(JSON.parse(new TextDecoder().decode(bytes)) as Record<string, string>);
  }
  return readProto(bytes)
    .filter((item) => item.field === 1 && item.value instanceof Uint8Array)
    .map((item, index) => {
      const name = readProto(item.value as Uint8Array).find((part) => part.field === 1)?.value;
      return [String(index), name instanceof Uint8Array ? new TextDecoder().decode(name) : ''];
    });
}

function unpackZstd(bytes: Uint8Array): Uint8Array {
  const isZstd = bytes[0] === 0x28 && bytes[1] === 0xb5 && bytes[2] === 0x2f && bytes[3] === 0xfd;
  if (!isZstd) return bytes;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const stream = new Decompress((chunk) => {
    size += chunk.length;
    if (size > MAX_ENTRY_SIZE) throw new ZipError('The deck contains a file that is too large.');
    chunks.push(chunk);
  });
  stream.push(bytes, true);
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
