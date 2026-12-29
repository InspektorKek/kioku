import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { makeReadable } from '@/anki/collection';
import { readZipDirectory, readZipEntry, type ByteSource } from '@/anki/zip';
import { createArchive, packMedia, unpackMedia } from '@/data/archive';
import { InvalidBackupError, restoreBackup } from '@/data/backup';
import type { Database } from '@/data/database';
import { copyDatabase, withExpoDatabase, withFileSink, withFileSource } from '@/data/expoFiles';
import { mediaKeys } from '@/data/mediaKeys';
import type { MediaStore } from '@/data/mediaStore';

import { temporaryFiles } from './expoTemporary';

const DATABASE = 'kioku.db';

export function createBackup(db: Database, media: MediaStore) {
  return {
    /** Puts the database and all images and sounds in one file and opens the share sheet for it. */
    async share(now: Date): Promise<void> {
      const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
      const copy = new File(Paths.cache, DATABASE);
      const file = new File(Paths.cache, `Kioku-${day}.kioku`);
      try {
        await copyDatabase(copy);
        await withFileSink(file, async (sink) => {
          const archive = createArchive(sink);
          await archive.add(DATABASE, await copy.bytes());
          for (const key of await mediaKeys(db)) await packMedia(archive, media, key);
          await archive.finish();
        });
        await Sharing.shareAsync(file.uri);
      } finally {
        for (const temporary of [copy, file]) if (temporary.exists) temporary.delete();
      }
    },

    /** `isSynced`: the other devices take over the restored state too. */
    restore: (uri: string, isSynced: boolean): Promise<void> =>
      withFileSource(uri, async (source) => {
        const { database, hasMedia } = await readBackup(source);
        await withExpoDatabase(makeReadable(database), async (copy) => {
          const added = hasMedia ? await unpackMedia(source, media) : [];
          const unused = await restoreBackup(copy, db, isSynced ? Date.now() : null).catch(async (error: unknown) => {
            for (const key of added) await media.remove(key);
            throw error;
          });
          for (const key of unused) await media.remove(key).catch(() => {}); // Only space is lost.
        });
      }).finally(() => temporaryFiles.discard(uri)),
  };
}

/** The first version of the app wrote the bare database; now it is in an archive with the media. */
async function readBackup(source: ByteSource): Promise<{ database: Uint8Array; hasMedia: boolean }> {
  const start = new TextDecoder().decode(await source.read(0, Math.min(15, source.size)));
  if (start === 'SQLite format 3') return { database: await source.read(0, source.size), hasMedia: false };
  const entry = (await readZipDirectory(source).catch(() => null))?.get(DATABASE);
  if (!entry) throw new InvalidBackupError('This file is not a Kioku backup.');
  return { database: await readZipEntry(source, entry), hasMedia: true };
}
