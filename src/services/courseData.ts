import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import levelsAsset from '@/assets/wanikani/levels.data';
import mnemonicAsset from '@/assets/wanikani/mnemonics.data';
import type { WanikaniMnemonic } from '@/courses/wanikani';

/**
 * The WaniKani course ships as two assets of the app, made by scripts/build-wanikani.mjs: the course itself
 * (8.5 MB of text) and the drawings of its radicals (2.8 MB). Assets, not JavaScript modules, so the bundle
 * carries no course data, and each file is read only when it is needed.
 */

/** Reads a bundled asset. In a development build the first read fetches it from Metro. */
async function readAsset(id: number): Promise<string> {
  const [asset] = await Asset.loadAsync(id);
  return new File(asset.localUri ?? asset.uri).text();
}

/** The text of the course data, read when the course is added. */
export const wanikaniData = (): Promise<string> => readAsset(levelsAsset);

let drawings: Promise<Record<string, [string, string]>> | undefined;

/** The illustration of a radical, read once and then kept in memory: only the cards that show one ask for it. */
export async function mnemonicOf(key: string): Promise<WanikaniMnemonic | undefined> {
  drawings ??= readAsset(mnemonicAsset).then((text) => JSON.parse(text) as Record<string, [string, string]>);
  const loaded = await drawings.catch((error: unknown) => {
    // The next card tries again.
    drawings = undefined;
    throw error;
  });
  const found = loaded[key];
  return found && { alt: found[0], svg: found[1] };
}
