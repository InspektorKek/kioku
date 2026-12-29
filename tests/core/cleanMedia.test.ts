import { removeLostMedia } from '@/data/cleanMedia';
import { createSyncStateRepository } from '@/data/syncStateRepository';
import { createNoteRepository } from '@/data/noteRepository';
import { createDeckRepository } from '@/data/deckRepository';

import { memoryMedia } from '../support/fixtures';
import { createTestDatabase } from '../support/nodeDatabase';

it('removes only the folders that nothing needs', async () => {
  const db = await createTestDatabase();
  const media = memoryMedia();
  const state = createSyncStateRepository(db);
  for (const key of ['used', 'waiting', 'lost', 'used-partial']) await media.write(key, 'a.png', new Uint8Array([1]));
  const deck = await createDeckRepository(db).create('Mine');
  await createNoteRepository(db).addWord(deck, { word: '犬', reading: '', meaning: 'dog' }, 'used');
  await state.save({ unusedMedia: ['waiting'] });
  await removeLostMedia({ db, state, media });
  expect(await media.keys()).toEqual(['used', 'waiting']);
});
