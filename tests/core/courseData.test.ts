import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { wanikaniCourse } from '@/courses/wanikani';
import { createCourseData, type CourseFiles } from '@/services/courseData';

const DATA = join(__dirname, '../../assets/wanikani');
const text = (name: string) => readFileSync(join(DATA, name), 'utf8');

function files() {
  const read = { levels: 0, mnemonics: 0 };
  const port: CourseFiles = {
    levels: async () => {
      read.levels++;
      return text('levels.data');
    },
    mnemonics: async () => {
      read.mnemonics++;
      return text('mnemonics.data');
    },
  };
  return { port, read };
}

it('reads the course text and the drawings through the asset port', async () => {
  const { port, read } = files();
  const data = createCourseData(port);
  // The course is not read until it is added; its text is the shipped file.
  expect(read).toEqual({ levels: 0, mnemonics: 0 });
  const levels = await data.wanikani();
  expect(levels).toBe(text('levels.data'));
  expect(wanikaniCourse(levels).collection.notes).toHaveLength(9721);
  expect(read).toEqual({ levels: 1, mnemonics: 0 });

  // A drawing is read once, kept, and looked up by its subject id.
  const expected = JSON.parse(text('mnemonics.data'))['1'] as [string, string];
  expect(await data.mnemonicOf('1')).toEqual({ alt: expected[0], svg: expected[1] });
  expect(await data.mnemonicOf('1')).toEqual({ alt: expected[0], svg: expected[1] });
  expect(await data.mnemonicOf('999999')).toBeUndefined();
  expect(read.mnemonics).toBe(1);
});

it('tries the drawings again after a failed read', async () => {
  let attempts = 0;
  const data = createCourseData({
    levels: async () => text('levels.data'),
    mnemonics: async () => {
      attempts++;
      if (attempts === 1) throw new Error('not yet');
      return text('mnemonics.data');
    },
  });
  await expect(data.mnemonicOf('1')).rejects.toThrow('not yet');
  expect(await data.mnemonicOf('1')).toMatchObject({ alt: expect.any(String) });
  expect(attempts).toBe(2);
});
