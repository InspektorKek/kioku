import { withDrawing } from '@/courses/kanjiPictures';
import { createDrawings, drawingUrl, type DrawingCache } from '@/services/drawings';

function site(answer: (url: string) => Promise<void>) {
  const files = new Map<string, string>();
  const asked: string[] = [];
  const cache: DrawingCache = {
    read: async (name) => files.get(name) ?? null,
    download: async (url, name) => {
      asked.push(url);
      await answer(url);
      files.set(name, 'cGlj');
    },
  };
  return { cache, asked };
}

it('loads a drawing once and then has it offline', async () => {
  const { cache, asked } = site(async () => {});
  const drawings = createDrawings(cache);
  expect(await Promise.all([drawings.of('休'), drawings.of('休')])).toEqual(Array(2).fill('data:image/webp;base64,cGlj'));
  expect(await createDrawings(cache).of('休')).toBe('data:image/webp;base64,cGlj');
  expect(asked).toEqual(['https://www.sonnakanji.com/art/4f11.webp']);
});

it('never holds a card back: without a connection, or with a slow one, there is no drawing', async () => {
  const offline = site(() => Promise.reject(new Error('offline')));
  const offlineDrawings = createDrawings(offline.cache);
  expect(await offlineDrawings.of('休')).toBeNull();
  // An offline failure is not a missing picture: the next card asks again.
  expect(await offlineDrawings.of('休')).toBeNull();
  expect(offline.asked).toEqual([drawingUrl('休'), drawingUrl('休')]);
  let finishFirst = () => {};
  let calls = 0;
  const slow = createDrawings(site(() => new Promise<void>((resolve) => { if (calls++ === 0) finishFirst = resolve; })).cache, 10);
  expect(await slow.of('休')).toBeNull();
  // The next card does not wait at all.
  const start = performance.now();
  expect(await slow.of('木')).toBeNull();
  expect(performance.now() - start).toBeLessThan(8);
  finishFirst();
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(await slow.of('休')).toContain('base64,cGlj');
});

it('does not ask again for a drawing that is not there', async () => {
  // Most kanji of the WaniKani course have no drawing on sonnakanji.com.
  const missing = site(() => Promise.reject(new Error('404')));
  const drawings = createDrawings(missing.cache);
  expect(await drawings.of('休')).toBeNull();
  expect(await drawings.of('休')).toBeNull();
  expect(missing.asked).toEqual(['https://www.sonnakanji.com/art/4f11.webp']);
});

it('forgets the oldest missing sign instead of all of them at once', async () => {
  const missing = site(() => Promise.reject(new Error('404')));
  const drawings = createDrawings(missing.cache);
  const sign = (i: number) => String.fromCodePoint(0x4e00 + i);
  for (let i = 0; i < 1001; i++) await drawings.of(sign(i));
  missing.asked.length = 0;
  // The first sign was evicted and is asked again; the second and third stay remembered until a new miss replaces them.
  await drawings.of(sign(0));
  await drawings.of(sign(2));
  expect(missing.asked).toEqual([drawingUrl(sign(0))]);
  await drawings.of(sign(1));
  expect(missing.asked).toEqual([drawingUrl(sign(0)), drawingUrl(sign(1))]);
}, 30_000);

it('names the source next to the drawing', () => {
  expect(withDrawing('<p></p><div class="story">x</div>', 'data:x')).toMatch(/<img [^>]*data:x">.*sonnakanji\.com.*<div class="story">x/);
});
