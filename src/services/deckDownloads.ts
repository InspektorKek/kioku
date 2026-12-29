import { File, Paths } from 'expo-file-system';

import { DeckLinkError, findDeckFile, type DeckFile } from '@/data/deckSource';

/** Null when the address does not exist. */
async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if (response.status === 404) return null;
  if (response.status === 403 || response.status === 429) throw new DeckLinkError('GitHub is busy. Try again in an hour.');
  if (!response.ok) throw new DeckLinkError(`GitHub answered with an error (${response.status}).`);
  return response.json();
}

export const deckDownloads = {
  newest: (source: string): Promise<DeckFile> => findDeckFile(source, fetchJson),
  /** Returns the address of a temporary file; the caller deletes it. */
  async download(url: string, onProgress: (fraction: number | null) => void, signal: AbortSignal): Promise<string> {
    const target = new File(Paths.cache, `download-${Date.now().toString(36)}.apkg`);
    const file = await File.downloadFileAsync(url, target, {
      signal,
      onProgress: ({ bytesWritten, totalBytes }) => onProgress(totalBytes > 0 ? bytesWritten / totalBytes : null),
    });
    return file.uri;
  },
  discard(uri: string): void {
    const file = new File(uri);
    if (file.exists) file.delete();
  },
};
