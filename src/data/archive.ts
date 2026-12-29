import { Zip, ZipPassThrough } from 'fflate';

import { isSafeFileName } from '@/anki/package';
import { readAhead, readZipDirectory, readZipEntry, type ByteSource } from '@/anki/zip';

import type { MediaStore } from './mediaStore';

export interface ByteSink {
  write(bytes: Uint8Array): Promise<void>;
}

/** The limits of a plain zip, the only kind that `readZipDirectory` accepts. */
const MAX_FILES = 65_000;
const MAX_SIZE = 4_000_000_000;

/** Writes a zip without compression, as images and sounds are compressed already. One file at a time is in memory. */
export function createArchive(sink: ByteSink) {
  let chunks: Uint8Array[] = [];
  let count = 0;
  let size = 0;
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    chunks.push(chunk);
  });
  const flush = async () => {
    const ready = chunks;
    chunks = [];
    for (const chunk of ready) {
      if (chunk.length > 0) await sink.write(chunk);
    }
  };
  return {
    async add(name: string, bytes: Uint8Array): Promise<void> {
      size += bytes.length;
      if (++count > MAX_FILES || size > MAX_SIZE) throw new Error('There are too many images and sounds for one file.');
      const file = new ZipPassThrough(name);
      zip.add(file);
      file.push(bytes, true);
      await flush();
    },
    async finish(): Promise<void> {
      zip.end();
      await flush();
    },
  };
}

const MEDIA = /^media\/([a-z0-9-]+)\/([^/]+)$/;

export async function packMedia(archive: ReturnType<typeof createArchive>, media: MediaStore, key: string): Promise<void> {
  for (const name of await media.list(key)) await archive.add(`media/${key}/${name}`, await media.read(key, name));
}

/** Unpacks the media folders that are missing here and returns their keys. A failure leaves none of them half filled. */
export async function unpackMedia(source: ByteSource, media: MediaStore): Promise<string[]> {
  const reader = readAhead(source);
  const folders = new Map<string, { name: string; read: () => Promise<Uint8Array> }[]>();
  for (const [path, entry] of await readZipDirectory(reader)) {
    const [, key, name] = MEDIA.exec(path) ?? [];
    if (!key || !isSafeFileName(name)) continue;
    folders.set(key, [...(folders.get(key) ?? []), { name, read: () => readZipEntry(reader, entry) }]);
  }
  const added: string[] = [];
  for (const [key, files] of folders) {
    if ((await media.list(key)).length > 0) continue;
    const partial = `${key}-partial`;
    await media.remove(partial);
    try {
      for (const file of files) await media.write(partial, file.name, await file.read());
      await media.rename(partial, key);
    } catch (error) {
      for (const done of [partial, ...added]) await media.remove(done);
      throw error;
    }
    added.push(key);
  }
  return added;
}
