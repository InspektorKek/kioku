import type { SqlReader } from './database';
import { mediaKeys } from './mediaKeys';
import type { MediaStore } from './mediaStore';
import type { SyncStateRepository } from './syncStateRepository';

interface Dependencies {
  db: SqlReader;
  state: Pick<SyncStateRepository, 'load'>;
  media: Pick<MediaStore, 'keys' | 'remove'>;
}

/**
 * Removes the folders that an import left when the app was killed. Only at the start of the app, before anything can
 * import or sync: a folder is filled before the database refers to it.
 */
export async function removeLostMedia({ db, state, media }: Dependencies): Promise<void> {
  const keys = await media.keys();
  if (keys.length === 0) return;
  // A sync still shows the old images until the new ones are here.
  const needed = new Set([...(await mediaKeys(db)), ...(await state.load()).unusedMedia]);
  for (const key of keys) if (!needed.has(key)) await media.remove(key);
}
