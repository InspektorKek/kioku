import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { mediaFolder } from '@/data/expoMediaStore';
import { PHOTO } from '@/data/noteRepository';

import { temporaryFiles } from './expoTemporary';

/** Sharp on any phone, and about a tenth of the size of a photo from the camera. */
const LONGEST_SIDE = 1200;

/** A small JPEG of its own: also without the place where the photo was taken. */
async function prepare({ canceled, assets }: ImagePicker.ImagePickerResult): Promise<string | null> {
  if (canceled) return null;
  const [{ uri, width, height }] = assets;
  const image = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > LONGEST_SIDE) image.resize(width > height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE });
  try {
    const small = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    return small.uri;
  } finally {
    // The picker's copy in full size.
    temporaryFiles.discard(uri);
  }
}

/** Photos for the user's own words. Each choice returns the address of a small copy, or null when the user cancels. */
export const expoPhotos = {
  async take(): Promise<string | null> {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      throw new Error('Kioku may not use the camera. Allow it in the Settings app, under Kioku.');
    }
    return prepare(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] }));
  },
  /** The system's picker shows the photos: the app sees only the chosen one and needs no permission. */
  choose: async (): Promise<string | null> => prepare(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] })),
  /** The address of a stored photo, or null while it is still on its way from another device. */
  stored(mediaKey: string): string | null {
    const file = new File(mediaFolder(mediaKey), PHOTO);
    return file.exists ? file.uri : null;
  },
  read: (uri: string): Promise<Uint8Array> => new File(uri).bytes(),
};
