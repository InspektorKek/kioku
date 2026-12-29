import type { Millis } from '@/domain/types';

import type { Database } from './database';

export interface SyncState {
  enabled: boolean;
  /** Name of this device among the files in iCloud. */
  device: string;
  /** The copy this device wrote last. */
  pushed: { stamp: string; mark: string } | null;
  /** The last copy taken from each other device. */
  seen: Record<string, string>;
  /** Media folders that a merge made useless, kept until the new ones are here. */
  unusedMedia: string[];
  finishedAt: Millis | null;
  /** Why the last attempt was not complete. */
  problem: string | null;
}

export interface SyncStateRepository {
  load(): Promise<SyncState>;
  save(change: Partial<SyncState>): Promise<void>;
}

const INITIAL: SyncState = { enabled: false, device: '', pushed: null, seen: {}, unusedMedia: [], finishedAt: null, problem: null };

export function createSyncStateRepository(db: Database): SyncStateRepository {
  const load = async (source: Pick<Database, 'first'>): Promise<SyncState> => {
    const row = await source.first<{ value: string }>('SELECT value FROM sync_state');
    return { ...INITIAL, ...(row ? (JSON.parse(row.value) as Partial<SyncState>) : {}) };
  };
  return {
    load: () => load(db),
    save: (change) =>
      db.transaction(async (tx) => {
        const value = JSON.stringify({ ...(await load(tx)), ...change });
        await tx.run('INSERT INTO sync_state (id, value) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET value = excluded.value', [value]);
      }),
  };
}
