import type { WanikaniMnemonic } from '@/courses/wanikani';

/**
 * The WaniKani course ships as two assets of the app, made by scripts/build-wanikani.mjs: the course itself
 * (8.5 MB of text) and the drawings of its radicals (2.8 MB). Assets, not JavaScript modules, so the bundle
 * carries no course data, and each file is read only when it is needed.
 *
 * This file is the port: the app plugs its assets in through expoCourseData, the tests plug the files in.
 */

/** Where the bundled files of the course are read from. */
export interface CourseFiles {
  /** The text of assets/wanikani/levels.data. */
  levels(): Promise<string>;
  /** The text of assets/wanikani/mnemonics.data. */
  mnemonics(): Promise<string>;
}

export interface CourseData {
  /** The text of the course data, read when the course is added. */
  wanikani(): Promise<string>;
  /** The illustration of a radical, read once and then kept in memory: only the cards that show one ask for it. */
  mnemonicOf(key: string): Promise<WanikaniMnemonic | undefined>;
}

/** Reads the two files of the course through the given port. */
export function createCourseData(files: CourseFiles): CourseData {
  let drawings: Promise<Record<string, [string, string]>> | undefined;
  return {
    wanikani: () => files.levels(),
    async mnemonicOf(key: string): Promise<WanikaniMnemonic | undefined> {
      drawings ??= files.mnemonics().then((text) => JSON.parse(text) as Record<string, [string, string]>);
      const loaded = await drawings.catch((error: unknown) => {
        // The next card tries again.
        drawings = undefined;
        throw error;
      });
      const found = loaded[key];
      return found && { alt: found[0], svg: found[1] };
    },
  };
}
