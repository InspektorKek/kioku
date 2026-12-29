/** Images and sounds, one folder for each imported deck and each own word with a photo. A folder never changes once it is filled. */
export interface MediaStore {
  /** Removes the folder and everything in it. */
  remove(key: string): Promise<void>;
  write(key: string, fileName: string, bytes: Uint8Array): Promise<void>;
  /** All folders there are. */
  keys(): Promise<string[]>;
  /** Names of the files, empty when there is no such folder. */
  list(key: string): Promise<string[]>;
  read(key: string, fileName: string): Promise<Uint8Array>;
  /** Takes the place of a folder `to` that may exist. */
  rename(from: string, to: string): Promise<void>;
}

/** A folder of its own for everything that brings files: a cancelled import can then never touch the files of another. */
export const newMediaKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
