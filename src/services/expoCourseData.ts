import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import levelsAsset from '@/assets/wanikani/levels.data';
import mnemonicAsset from '@/assets/wanikani/mnemonics.data';

import { createCourseData } from './courseData';

/** Reads a bundled asset. In a development build the first read fetches it from Metro. */
async function readAsset(id: number): Promise<string> {
  const [asset] = await Asset.loadAsync(id);
  return new File(asset.localUri ?? asset.uri).text();
}

/** The course data of the app: the two asset files of assets/wanikani. */
export const expoCourseData = createCourseData({
  levels: () => readAsset(levelsAsset),
  mnemonics: () => readAsset(mnemonicAsset),
});
