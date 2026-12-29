import { Directory, File, Paths } from 'expo-file-system';
import { getLinkingURL } from 'expo-linking';
import { Linking } from 'react-native';

import { isInside, plainAddress } from './fileAddress';

/** iOS copies a file that another app opens in Kioku here, and leaves it to the app. */
const inbox = () => new Directory(Paths.document, 'Inbox');

/** What the pickers, downloads, backups and syncs of an earlier run left when the app was killed. */
const LEFTOVER = /^(DocumentPicker|ImagePicker|ImageManipulator|download-.*|cloud-.*|Kioku-.*\.kioku|kioku\.db)$/;

export const temporaryFiles = {
  /** Deletes the app's own copy of a chosen file. A file anywhere else belongs to the user and stays. */
  discard(uri: string): void {
    try {
      if (!isInside(uri, Paths.cache.uri) && !isInside(uri, inbox().uri)) return;
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // Only space is lost, until the next start.
    }
  },
  /** Only at the start of the app: later these files are in use. */
  async clear(): Promise<void> {
    // The file that has just opened the app, or arrived since, is still to be imported. No `await` after this.
    const opened = [await Linking.getInitialURL(), getLinkingURL()].map((uri) => plainAddress(uri ?? ''));
    const received = inbox();
    const lost = [
      ...Paths.cache.list().filter((item) => LEFTOVER.test(item.name)),
      ...(received.exists ? received.list().filter((item) => !opened.includes(plainAddress(item.uri))) : []),
    ];
    for (const item of lost) item.delete();
  },
};
