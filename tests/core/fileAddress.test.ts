import { isInside, plainAddress } from '@/services/fileAddress';

const CACHE = 'file:///var/mobile/Containers/Data/Application/A/Library/Caches/';

it('knows one file by all its addresses', () => {
  const composed = `file:///private/var/Inbox/${encodeURIComponent('が 100% #1.apkg'.normalize('NFC'))}`;
  const decomposed = `file:///var/Inbox/${encodeURIComponent('が 100% #1.apkg'.normalize('NFD'))}`;
  expect(composed).not.toBe(decomposed);
  expect(plainAddress(composed)).toBe(plainAddress(decomposed));
});

it('counts only files that really lie in the folder', () => {
  expect(isInside(`${CACHE}DocumentPicker/a%20b.apkg`, CACHE)).toBe(true);
  expect(isInside(`${CACHE.replace('/var', '/private/var')}a.apkg`, CACHE)).toBe(true);
  expect(isInside(`${CACHE.slice(0, -1)}-other/a.apkg`, CACHE)).toBe(false);
  for (const up of ['..', '%2e%2e']) expect(isInside(`${CACHE}${up}/${up}/Documents/SQLite/kioku.db`, CACHE)).toBe(false);
  expect(isInside(`${CACHE}..%2F..%2FDocuments%2FSQLite%2Fkioku.db`, CACHE)).toBe(false);
});
