import { newMediaKey, type MediaStore } from '@/data/mediaStore';
import { PHOTO, type NewWord, type NoteRepository } from '@/data/noteRepository';

type Media = Pick<MediaStore, 'write' | 'remove'>;

export async function saveWord({ notes, media }: { notes: Pick<NoteRepository, 'addWord'>; media: Media }, deckId: number, word: NewWord, photo: Uint8Array | null) {
  if (!photo) return notes.addWord(deckId, word);
  await withStoredPhoto(media, photo, (key) => notes.addWord(deckId, word, key));
}

/** `photo`: a new one, null to take it away, or `keep`. A new photo gets a new folder, which tells other devices to fetch it. */
export async function changeWord(
  { notes, media }: { notes: Pick<NoteRepository, 'changeWord'>; media: Media },
  cardId: number,
  word: NewWord,
  photo: Uint8Array | null | 'keep',
) {
  const unused =
    photo === 'keep' || photo === null
      ? await notes.changeWord(cardId, word, photo === 'keep' ? undefined : null)
      : await withStoredPhoto(media, photo, (key) => notes.changeWord(cardId, word, key));
  for (const key of unused) await media.remove(key).catch(() => {}); // Only space is lost.
}

/** The photo is stored first: a card never points to a file that is not there. */
async function withStoredPhoto<T>(media: Media, photo: Uint8Array, save: (key: string) => Promise<T>): Promise<T> {
  const key = newMediaKey();
  try {
    await media.write(key, PHOTO, photo);
    return await save(key);
  } catch (error) {
    await media.remove(key);
    throw error;
  }
}
