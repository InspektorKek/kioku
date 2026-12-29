import { DeckLinkError, findDeckFile, normalizeDeckLink } from '@/data/deckSource';
import { createDeckRepository } from '@/data/deckRepository';

import { createTestDatabase } from '../support/nodeDatabase';

it.each([
  ['github.com/donkuri/Kaishi', 'https://github.com/donkuri/Kaishi'],
  [' https://github.com/donkuri/Kaishi/releases/tag/v2 ', 'https://github.com/donkuri/Kaishi'],
  ['https://github.com/a/b.git', 'https://github.com/a/b'],
  ['https://example.com/x/deck.apkg?dl=1', 'https://example.com/x/deck.apkg?dl=1'],
])('understands the link %j', (link, expected) => expect(normalizeDeckLink(link)).toBe(expected));

it.each(['', 'kaishi', 'http://example.com/deck.apkg', 'https://example.com/', 'file:///x/deck.apkg', 'https://github.com/donkuri'])(
  'refuses the link %j',
  (link) => expect(() => normalizeDeckLink(link)).toThrow(DeckLinkError),
);

it('finds the deck in the latest release', async () => {
  const asked: string[] = [];
  const assets = [
    { name: 'notes.txt', browser_download_url: 'https://x/notes.txt' },
    { name: 'Deck.v2.apkg', browser_download_url: 'https://x/Deck.v2.apkg' },
  ];
  const find = (answer: unknown) => findDeckFile('https://github.com/a/b', async (url) => (asked.push(url), answer));
  expect(await find({ tag_name: 'v2', assets })).toEqual({ url: 'https://x/Deck.v2.apkg', version: 'v2' });
  expect(asked).toEqual(['https://api.github.com/repos/a/b/releases/latest']);
  await expect(find(null)).rejects.toThrow('no release');
  await expect(find({ tag_name: 'v2', assets: assets.slice(0, 1) })).rejects.toThrow('no release');
});

it('remembers where a deck came from', async () => {
  const decks = createDeckRepository(await createTestDatabase());
  await decks.ensure('Kaishi::Sub');
  await decks.setSource('Kaishi', 'https://github.com/a/b', 'v2');
  const [deck] = await decks.tree(Date.now());
  expect(deck).toMatchObject({ source: 'https://github.com/a/b', sourceVersion: 'v2', children: [{ source: null }] });
});
