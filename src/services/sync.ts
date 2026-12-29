import { createMutex, type Database, type SqlReader } from '@/data/database';
import { mediaKeys } from '@/data/mediaKeys';
import type { MediaStore } from '@/data/mediaStore';
import { contentMark, mergeSnapshot } from '@/data/merge';
import type { SyncState, SyncStateRepository } from '@/data/syncStateRepository';
import type { Millis } from '@/domain/types';

/** A folder that every device of the user sees, sooner or later. */
export interface Cloud {
  isAvailable(): Promise<boolean>;
  list(): Promise<string[]>;
  remove(name: string): Promise<void>;
  /** Hands a copy of a device's database to `task`. */
  readDatabase<T>(name: string, task: (db: SqlReader) => Promise<T>): Promise<T>;
  /** Stores a copy of this device's database. */
  writeDatabase(name: string): Promise<void>;
  readMedia(name: string): Promise<void>;
  writeMedia(name: string, key: string): Promise<void>;
}

interface Dependencies {
  db: Database;
  state: SyncStateRepository;
  media: Pick<MediaStore, 'list' | 'remove'>;
  cloud: Cloud;
}

/** Every device writes only its own files, so two devices can never overwrite each other. */
const COPY = /^([a-z0-9]+)_([a-z0-9]+)\.kioku$/;
const MEDIA = /^([a-z0-9-]+)\.media$/;
const copyName = (device: string, stamp: string) => `${device}_${stamp}.kioku`;
const mediaName = (key: string) => `${key}.media`;

const newDevice = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function createSync({ db, state, media, cloud }: Dependencies) {
  const exclusive = createMutex();

  /** Returns true when something arrived from another device. */
  async function exchange(now: Millis): Promise<boolean> {
    if (!(await cloud.isAvailable())) throw new Error('iCloud Drive is off for Kioku.');
    const saved = await state.load();
    let { device, pushed } = saved;
    const seen = { ...saved.seen };
    let unusedMedia = saved.unusedMedia;
    const problems: string[] = [];
    const attempt = async (task: () => Promise<void>) => {
      try {
        await task();
        return true;
      } catch (error) {
        problems.push(messageOf(error));
        return false;
      }
    };

    const names = await cloud.list();
    const copies = names.flatMap((name) => {
      const [, owner, stamp] = COPY.exec(name) ?? [];
      return owner ? [{ name, owner, stamp }] : [];
    });
    // A newer copy under our name: this phone was restored from another one, which still uses the name.
    const isTaken = copies.some(({ owner, stamp }) => owner === device && stamp > (pushed?.stamp ?? ''));
    if (!device || isTaken) {
      device = newDevice();
      pushed = null;
      await state.save({ device, pushed });
    }

    let changed = false;
    const newest = new Map<string, string>();
    for (const { owner, stamp } of copies) if (stamp > (newest.get(owner) ?? '')) newest.set(owner, stamp);
    for (const [owner, stamp] of newest) {
      if (owner === device || seen[owner] === stamp) continue;
      await attempt(async () => {
        const unused = await cloud.readDatabase(copyName(owner, stamp), (source) => mergeSnapshot(source, db));
        unusedMedia = [...unusedMedia, ...unused];
        seen[owner] = stamp;
        await state.save({ seen, unusedMedia });
        changed = true;
      });
    }
    const knowsAll = problems.length === 0;

    const stored = new Set(names.flatMap((name) => MEDIA.exec(name)?.[1] ?? []));
    const used = await mediaKeys(db);
    let missing = 0;
    for (const key of used) {
      const isHere = (await media.list(key)).length > 0;
      if (isHere && !stored.has(key)) await attempt(() => cloud.writeMedia(mediaName(key), key));
      if (isHere) continue;
      if (stored.has(key) && (await attempt(() => cloud.readMedia(mediaName(key))))) changed = true;
      else missing++;
    }
    if (missing === 0) {
      for (const key of unusedMedia) if (!used.includes(key)) await media.remove(key).catch(() => {}); // Only space is lost.
      if (unusedMedia.length > 0) await state.save({ unusedMedia: [] });
    } else if (problems.length === 0) {
      problems.push('Some images and sounds are still on their way from another device.');
    }

    const mark = await contentMark(db);
    const isStored = pushed !== null && names.includes(copyName(device, pushed.stamp));
    if (!isStored || pushed?.mark !== mark) {
      const stamp = now.toString(36);
      // Remembered first: after a crash in between the file is missing and is written again.
      await state.save({ pushed: { stamp, mark } });
      await cloud.writeDatabase(copyName(device, stamp));
      pushed = { stamp, mark };
    }

    const old = copies.filter(({ owner, stamp }) => (owner === device ? stamp !== pushed?.stamp : stamp !== newest.get(owner)));
    // What nobody uses. If another device has just begun to use it, that device writes it again.
    const staleMedia = knowsAll && missing === 0 ? [...stored].filter((key) => !used.includes(key)).map(mediaName) : [];
    // Only space is lost when this fails, and the next time tries again.
    for (const name of [...old.map((copy) => copy.name), ...staleMedia]) await cloud.remove(name).catch(() => {});

    if (problems.length > 0) throw new IncompleteSyncError(problems[0], changed);
    return changed;
  }

  return {
    status: (): Promise<SyncState> => state.load(),
    isAvailable: () => cloud.isAvailable(),
    setEnabled: (enabled: boolean) => state.save({ enabled, problem: null }),
    /** Returns true when the screens have something new to show. A failure is kept in the status. */
    run: (now: Millis): Promise<boolean> =>
      exclusive(async () => {
        if (!(await state.load()).enabled) return false;
        try {
          const changed = await exchange(now);
          await state.save({ finishedAt: now, problem: null });
          return changed;
        } catch (error) {
          await state.save({ problem: messageOf(error) });
          return error instanceof IncompleteSyncError && error.changed;
        }
      }),
  };
}

class IncompleteSyncError extends Error {
  constructor(
    message: string,
    readonly changed: boolean,
  ) {
    super(message);
  }
}
