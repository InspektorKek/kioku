import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { strokesOf, writableSigns } from '@/data/strokes';
import { isSameStroke, type Point } from '@/domain/strokeMatch';

const line = (from: Point, to: Point, count = 10): Point[] =>
  Array.from({ length: count }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / (count - 1), from[1] + ((to[1] - from[1]) * i) / (count - 1)]);

describe('a drawn stroke', () => {
  const across = line([15, 55], [95, 52]);
  it.each([
    ['a shaky line in the same place', line([18, 60], [90, 50], 4), true],
    ['a line drawn slowly at its start', [...line([15, 55], [25, 55], 40), ...line([25, 55], [95, 52], 5)], true],
    ['the wrong direction', line([95, 52], [15, 55]), false],
    ['another place', line([15, 15], [95, 15]), false],
    ['another direction', line([55, 10], [55, 100]), false],
    ['a line that stops early', line([15, 55], [40, 54]), false],
    ['a dot', [[15, 55]] as Point[], false],
    ['nothing', [], false],
  ])('%s', (_, drawn, right) => {
    expect(isSameStroke(drawn, across)).toBe(right);
  });

  it('may be a dot when the stroke is short', () => {
    expect(isSameStroke([[50, 50]], line([50, 48], [54, 54]))).toBe(true);
  });
});

it('knows how to write every kana, kanji and word of the courses', () => {
  for (const course of [kanaCourse(), kanjiCourse()]) {
    const parts = course.collection.notetypes.find((notetype) => notetype.name === 'Kioku Kanji Part')?.id;
    for (const { fields, notetypeId } of course.collection.notes) {
      if (notetypeId === parts) continue;
      const signs = [...fields[0]].filter((sign) => /[\u3041-\u30fa\u4e00-\u9fff]/.test(sign));
      expect([fields[0], signs.filter((sign) => strokesOf(sign).length === 0)]).toEqual([fields[0], []]);
    }
  }
});

it('finds the signs of a text once and in order', () => {
  expect(writableSigns('食べ物を食べる!')).toEqual(['食', 'べ', '物', 'を', 'る']);
  expect(writableSigns('to eat')).toEqual([]);
  expect(strokesOf('食')).toHaveLength(9);
});
