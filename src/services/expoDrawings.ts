import { Directory, File, Paths } from 'expo-file-system';

import type { DrawingCache } from './drawings';

/** In the caches folder: iOS may empty it, and a backup leaves it out. */
const folder = () => new Directory(Paths.cache, 'drawings');

export const expoDrawingCache: DrawingCache = {
  async read(name) {
    const file = new File(folder(), name);
    return file.exists ? file.base64() : null;
  },
  async download(url, name) {
    folder().create({ intermediates: true, idempotent: true });
    // Under another name first: half a picture must never look like a whole one.
    const partial = new File(folder(), `${name}.partial`);
    if (partial.exists) partial.delete();
    try {
      await File.downloadFileAsync(url, partial);
      await partial.move(new File(folder(), name));
    } catch (error) {
      if (partial.exists) partial.delete();
      throw error;
    }
  },
};
