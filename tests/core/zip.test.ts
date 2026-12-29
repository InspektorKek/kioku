import { readAhead } from '@/anki/zip';

it('reads ahead with few reads and always returns the right bytes', async () => {
  const data = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
  let reads = 0;
  const source = readAhead(
    { size: data.length, read: async (offset, length) => (reads++, data.slice(offset, offset + length)) },
    100,
  );
  for (let at = 0; at < 1000; at += 10) expect(await source.read(at, 10)).toEqual(data.slice(at, at + 10));
  expect(reads).toBe(10);
  for (const [at, length] of [[950, 50], [0, 100], [5, 500], [995, 20], [40, 0]]) {
    expect(await source.read(at, length)).toEqual(data.slice(at, at + length));
  }
  const mine = await source.read(0, 10);
  mine.fill(9);
  expect(await source.read(0, 10)).toEqual(data.slice(0, 10));
});
