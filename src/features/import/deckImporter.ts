import { makeReadable, readCollection, type AnkiCollection, type CollectionReader } from '@/anki/collection';
import { openPackage, type AnkiPackage } from '@/anki/package';
import type { ByteSource } from '@/anki/zip';
import { newMediaKey, type MediaStore } from '@/data/mediaStore';
import type { ImportSummary, NoteRepository } from '@/data/noteRepository';

/** Opens the SQLite file from a package, runs the task and always cleans up. */
export type WithCollection = <T>(
  bytes: Uint8Array,
  task: (reader: CollectionReader) => Promise<T>,
) => Promise<T>;

export interface DeckPreview {
  decks: { name: string; cards: number }[];
  notes: number;
  cards: number;
  media: number;
  /** Cards that already have progress in Anki. */
  studied: number;
}

export interface PreparedImport {
  preview: DeckPreview;
  run(options: { keepProgress: boolean }, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<ImportSummary>;
}

export class EmptyDeckError extends Error {
  constructor() {
    super('This deck has no cards.');
  }
}

interface Dependencies {
  notes: Pick<NoteRepository, 'importCollection'>;
  media: MediaStore;
  withCollection: WithCollection;
}

/** Share of the progress bar given to media, by far the slowest part of a deck with audio. */
const MEDIA_SHARE = 0.8;
/** Enough to hide the cost of a native call, few enough to keep the memory flat. */
const WRITES_AT_ONCE = 16;

export async function prepareImport(source: ByteSource, deps: Dependencies): Promise<PreparedImport> {
  const pkg = await openPackage(source);
  const collection = await deps.withCollection(makeReadable(pkg.collection), readCollection);
  if (collection.cards.length === 0) throw new EmptyDeckError();

  return {
    preview: describe(collection, pkg),
    async run({ keepProgress }, onProgress, signal) {
      const mediaKey = pkg.media.length > 0 ? newMediaKey() : null;
      try {
        if (mediaKey) {
          await copyMedia(pkg, deps.media, mediaKey, (part) => onProgress(part * MEDIA_SHARE), signal);
        }
        const share = mediaKey ? MEDIA_SHARE : 0;
        const summary = await deps.notes.importCollection(
          collection,
          { mediaKey, keepProgress },
          (part) => onProgress(share + part * (1 - share)),
          signal,
        );
        for (const key of summary.unusedMedia) await deps.media.remove(key).catch(() => {}); // Only space is lost.
        return summary;
      } catch (error) {
        if (mediaKey) await deps.media.remove(mediaKey);
        throw error;
      }
    },
  };
}

async function copyMedia(
  pkg: AnkiPackage,
  store: MediaStore,
  key: string,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  for (let start = 0; start < pkg.media.length; start += WRITES_AT_ONCE) {
    signal?.throwIfAborted();
    const writes: Promise<void>[] = [];
    try {
      for (const file of pkg.media.slice(start, start + WRITES_AT_ONCE)) {
        const bytes = await pkg.readMedia(file);
        writes.push(store.write(key, file.name, bytes));
      }
    } finally {
      // Also after a failure: the caller then deletes the folder, and no write may arrive after that.
      await Promise.allSettled(writes);
    }
    await Promise.all(writes);
    onProgress(Math.min(start + WRITES_AT_ONCE, pkg.media.length) / pkg.media.length);
  }
}

function describe(collection: AnkiCollection, pkg: AnkiPackage): DeckPreview {
  const counts = new Map<number, number>();
  for (const card of collection.cards) counts.set(card.deckId, (counts.get(card.deckId) ?? 0) + 1);
  return {
    decks: collection.decks
      .map((deck) => ({ name: deck.name, cards: counts.get(deck.id) ?? 0 }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
    notes: collection.notes.length,
    cards: collection.cards.length,
    media: pkg.media.length,
    studied: collection.cards.filter((card) => card.schedule).length,
  };
}
