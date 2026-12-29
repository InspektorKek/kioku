import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';

import { makeReadable } from '@/anki/collection';
import { createArchive, packMedia, unpackMedia } from '@/data/archive';
import { copyDatabase, withExpoDatabase, withFileSink, withFileSource } from '@/data/expoFiles';
import type { MediaStore } from '@/data/mediaStore';

import type { Cloud } from './sync';

/** From modules/cloud-files; missing on Android. */
const files = requireOptionalNativeModule<{
  isAvailable(): Promise<boolean>;
  list(): Promise<string[]>;
  read(name: string, targetUri: string): Promise<void>;
  write(sourceUri: string, name: string): Promise<void>;
  remove(name: string): Promise<void>;
}>('CloudFiles');

function requireFiles() {
  if (!files) throw new Error('iCloud is not available on this device.');
  return files;
}

export const hasCloud = files !== null;

/** Runs `task` with a temporary file that is gone afterwards. */
async function withTemporary<T>(name: string, task: (file: File) => Promise<T>): Promise<T> {
  const file = new File(Paths.cache, `cloud-${name}`);
  try {
    return await task(file);
  } finally {
    if (file.exists) file.delete();
  }
}

export const createCloud = (media: MediaStore): Cloud => ({
  isAvailable: async () => (await files?.isAvailable()) ?? false,
  list: () => requireFiles().list(),
  remove: (name) => requireFiles().remove(name),
  readDatabase: (name, task) =>
    withTemporary(name, async (file) => {
      await requireFiles().read(name, file.uri);
      return withExpoDatabase(makeReadable(await file.bytes()), task);
    }),
  writeDatabase: (name) =>
    withTemporary(name, async (file) => {
      await copyDatabase(file);
      await requireFiles().write(file.uri, name);
    }),
  readMedia: (name) =>
    withTemporary(name, async (file) => {
      await requireFiles().read(name, file.uri);
      await withFileSource(file.uri, (source) => unpackMedia(source, media));
    }),
  writeMedia: (name, key) =>
    withTemporary(name, async (file) => {
      await withFileSink(file, async (sink) => {
        const archive = createArchive(sink);
        await packMedia(archive, media, key);
        await archive.finish();
      });
      await requireFiles().write(file.uri, name);
    }),
});
