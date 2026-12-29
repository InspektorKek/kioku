import { Directory, File, Paths } from 'expo-file-system';

import type { MediaStore } from './mediaStore';

/** The folder of the page for cards without images. */
export const NO_MEDIA = 'none';

/** Resolved on every call: iOS moves the app container between installs. */
export function mediaFolder(key: string): Directory {
  return new Directory(Paths.document, 'media', key);
}

export const expoMediaStore: MediaStore = {
  async write(key, fileName, bytes) {
    const folder = mediaFolder(key);
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    const file = new File(folder, fileName);
    if (file.exists) file.delete();
    file.create();
    const handle = file.open();
    try {
      await handle.writeBytes(bytes);
    } finally {
      handle.close();
    }
  },
  async remove(key) {
    const folder = mediaFolder(key);
    if (folder.exists) folder.delete();
  },
  async keys() {
    const root = new Directory(Paths.document, 'media');
    // Cards without files use `none` for their page.
    return root.exists ? root.list().map((folder) => folder.name).filter((name) => name !== NO_MEDIA) : [];
  },
  async list(key) {
    const folder = mediaFolder(key);
    // The page of `writeCardPage` is ours, not the deck's.
    return folder.exists ? folder.list().map((file) => file.name).filter((name) => !name.startsWith('.')) : [];
  },
  read: (key, fileName) => new File(mediaFolder(key), fileName).bytes(),
  async rename(from, to) {
    await expoMediaStore.remove(to);
    await mediaFolder(from).move(mediaFolder(to));
  },
};

/** The page that shows a card has to live next to the deck's images to load them. */
export function writeCardPage(key: string, html: string): string {
  const folder = mediaFolder(key);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const page = new File(folder, '.kioku.html');
  if (!page.exists) page.create();
  page.write(html);
  return page.uri;
}
