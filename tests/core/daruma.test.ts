import { after, celebrate, greet, idle, lengthOf, REST, type Act, type Joint } from '@/ui/daruma/acts';
import { curve } from '@/ui/daruma/curve';

const FRAME = 1000 / 60;
const frames = (act: Act, joint: Joint) => {
  const at = curve(act[joint]!);
  return Array.from({ length: Math.ceil(lengthOf(act) / FRAME) + 1 }, (_, i) => at(i * FRAME));
};
const jointsOf = (act: Act) => Object.keys(act) as Joint[];

it('a curve passes through its keys and never beyond them', () => {
  const at = curve([[0, 0], [100, 1], [300, 0.2], [400, 0.2]]);
  expect([0, 100, 300, 350, 900].map(at)).toEqual([0, 1, 0.2, expect.closeTo(0.2), 0.2]);
  const values = Array.from({ length: 401 }, (_, t) => at(t));
  expect([Math.min(...values), Math.max(...values)]).toEqual([0, 1]);
});

it('waiting ends in the pose it starts with, so its loop has no seam', () => {
  for (const joint of jointsOf(idle)) {
    const values = frames(idle, joint);
    expect(values.at(-1)).toBeCloseTo(REST[joint]);
    expect(values[0]).toBe(REST[joint]);
  }
});

it.each([['greet', greet], ['celebrate', celebrate], ['idle', idle]] as const)('%s starts at rest and has no jerk between frames', (_, act) => {
  for (const joint of jointsOf(act)) {
    const values = frames(act, joint);
    expect(values[0]).toBe(REST[joint]);
    // A hop has to leave the ground at full speed.
    if (joint === 'lift') continue;
    const reach = Math.max(...values) - Math.min(...values);
    const steps = values.slice(1).map((value, i) => value - values[i]);
    const kicks = steps.slice(1).map((step, i) => Math.abs(step - steps[i]));
    expect(Math.max(...kicks) / reach).toBeLessThan(0.12);
  }
});

it('after joy the doll can go on waiting', () => {
  for (const joint of jointsOf(idle)) if (celebrate[joint]) expect(celebrate[joint]!.at(-1)![1]).toBe(REST[joint]);
});

it('waiting after joy drives every joint of the joy, so a redraw cannot bring the empty eye back', () => {
  const waiting = after(celebrate, idle);
  expect(jointsOf(waiting)).toEqual(expect.arrayContaining(jointsOf(celebrate)));
  for (const joint of ['joy', 'secondEye', 'ground'] as const) {
    for (const value of frames(waiting, joint)) expect(value).toBeCloseTo(1, 9);
  }
  expect(lengthOf(waiting)).toBe(lengthOf(idle));
  expect(waiting).toMatchObject(idle);
});

it('the greeting is over when the launch screen fades: the body rests, the smile stays, and it is short', () => {
  for (const joint of ['tilt', 'faceX', 'faceY', 'stretch'] as const) expect(greet[joint]!.at(-1)![1]).toBe(REST[joint]);
  for (const joint of ['smile', 'joy'] as const) expect(greet[joint]!.at(-1)![1]).toBe(1);
  expect(lengthOf(greet)).toBeLessThanOrEqual(2000);
});
