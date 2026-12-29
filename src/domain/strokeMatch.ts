export type Point = readonly [x: number, y: number];

/** KanjiVG draws every sign in a square of this size. */
export const SIGN_SIZE = 109;

const SAMPLES = 16;
/** Average and end-point distance that still counts as the same stroke: handwriting is not print. */
const MEAN_DISTANCE = 0.16 * SIGN_SIZE;
const END_DISTANCE = 0.27 * SIGN_SIZE;

/** Whether the drawn line is this stroke: the right place, shape and direction. */
export function isSameStroke(drawn: readonly Point[], expected: readonly Point[]): boolean {
  if (drawn.length === 0 || expected.length === 0) return false;
  const [a, b] = [resample(drawn), resample(expected)];
  const [drawnLength, length] = [lengthOf(drawn), lengthOf(expected)];
  // Short strokes may be drawn as a dot; long ones must have about the right length.
  if (length > 0.2 * SIGN_SIZE && (drawnLength < 0.4 * length || drawnLength > 2.2 * length)) return false;
  const forward = meanDistance(a, b);
  if (forward > MEAN_DISTANCE) return false;
  if (distance(a[0], b[0]) > END_DISTANCE || distance(a.at(-1)!, b.at(-1)!) > END_DISTANCE) return false;
  return drawnLength < 0.05 * SIGN_SIZE || forward <= meanDistance(a, [...b].reverse());
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (line: readonly Point[]) => line.slice(1).reduce((sum, point, i) => sum + distance(line[i], point), 0);
const meanDistance = (a: readonly Point[], b: readonly Point[]) => a.reduce((sum, point, i) => sum + distance(point, b[i]), 0) / a.length;

/** Points at equal distances along the line, so the speed of the finger does not matter. */
function resample(line: readonly Point[]): Point[] {
  const step = lengthOf(line) / (SAMPLES - 1);
  if (step === 0) return Array.from({ length: SAMPLES }, () => line[0]);
  const points: Point[] = [line[0]];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const [from, to] = [line[i - 1], line[i]];
    const part = distance(from, to);
    while (points.length < SAMPLES && part > 0 && walked + part >= step * points.length) {
      const share = (step * points.length - walked) / part;
      points.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
    }
    walked += part;
  }
  while (points.length < SAMPLES) points.push(line.at(-1)!);
  return points;
}
