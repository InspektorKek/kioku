/** Finds the newest version of a deck that its author publishes on GitHub, or a file behind a direct link. */

export interface DeckFile {
  url: string;
  /** Name of the release; null for a plain file, which has no versions to compare. */
  version: string | null;
}

export type FetchJson = (url: string) => Promise<unknown>;

export class DeckLinkError extends Error {}

const GITHUB = /^https:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i;
const DECK_FILE = /\.(apkg|colpkg)$/i;

/** One spelling for each source, so that it can be stored: a repository, or the address of a file. */
export function normalizeDeckLink(link: string): string {
  const text = link.trim();
  const url = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  const [, owner, repository] = GITHUB.exec(url) ?? [];
  if (owner) return `https://github.com/${owner}/${repository}`;
  if (/^https:\/\/[^/?#]+\.[^/?#]+\/[^?#]*\.(apkg|colpkg)([?#].*)?$/i.test(url)) return url;
  throw new DeckLinkError('Enter the address of a GitHub project or a link that ends in “.apkg”.');
}

export const isVersioned = (source: string): boolean => GITHUB.test(source);

export async function findDeckFile(source: string, fetchJson: FetchJson): Promise<DeckFile> {
  const [, owner, repository] = GITHUB.exec(source) ?? [];
  if (!owner) return { url: source, version: null };
  const release = (await fetchJson(`https://api.github.com/repos/${owner}/${repository}/releases/latest`)) as {
    tag_name?: string;
    assets?: { name: string; browser_download_url: string }[];
  } | null;
  const file = release?.assets?.find((asset) => DECK_FILE.test(asset.name));
  if (!release?.tag_name || !file) throw new DeckLinkError('This GitHub project has no release with an Anki deck.');
  return { url: file.browser_download_url, version: release.tag_name };
}
