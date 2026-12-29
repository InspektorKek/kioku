import { flight, swings, type Key } from './curve';

/** Everything that can move, with its value at rest. */
export const REST = {
  /** Degrees. The doll rolls on its round bottom. */
  tilt: 0,
  /** Share of the doll's height, up is positive. */
  lift: 0,
  /** 1 is the normal height. The width changes the other way, so the doll keeps its volume. */
  stretch: 1,
  /** -1 to 1. The face slides over the round body, which reads as a turn of the head. */
  faceX: 0,
  faceY: 0,
  /** -1 to 1: where both eyes look; right is positive. */
  lookX: 0,
  /** 1 closes the eyes for a blink. */
  blink: 0,
  /** 1 closes them with a smile: the cheeks push the lower lids up. */
  smile: 0,
  /** 1 raised, -1 frowning. */
  brows: 0,
  /** 1 shows the mouth. */
  joy: 0,
  /** 1 painted, 0 empty: the second eye is painted when a goal is reached. */
  secondEye: 0,
  /** 1 shows the shadow. The system launch screen has none, so it comes in slowly. */
  ground: 0,
};
export type Joint = keyof typeof REST;
export type Act = Partial<Record<Joint, Key[]>>;

const blink = (at: number): Key[] => [[at, 0], [at + 120, 1], [at + 165, 1], [at + 430, 0]];

/** The doll waits: it breathes, glances aside and blinks, never at an even pace. Starts and ends at rest, for a loop. */
export const idle: Act = {
  stretch: [[0, 1], [1700, 1.014], [3600, 1], [5300, 1.014], [7200, 1]],
  faceY: [[0, 0], [1850, -0.12], [3750, 0], [5450, -0.12], [7200, 0]],
  tilt: [[0, 0], [2000, 0.7], [5200, -0.7], [7200, 0]],
  lookX: [[0, 0], [2700, 0], [2960, 0.55], [4300, 0.55], [4600, 0], [7200, 0]],
  faceX: [[0, 0], [2760, 0], [3300, 0.3], [4380, 0.3], [5000, 0], [7200, 0]],
  blink: [[0, 0], ...blink(1300), ...blink(4270), [7200, 0]],
};

/**
 * Launch: the doll leans back a little, rolls forward with a smile and finds its balance. The app waits for all of it,
 * so it is short, and it ends smiling: taking the smile back would only add time.
 */
export const greet: Act = {
  ground: [[0, 0], [420, 1]],
  tilt: [[0, 0], [380, -2.6], ...swings(880, 5, 500, 0.4, 2)],
  // The face starts and stops later than the body.
  faceX: [[0, 0], [470, -0.16], ...swings(980, 0.3, 460, 0.4, 2)],
  faceY: [[0, 0], [380, 0.12], [900, -0.22], [1800, 0]],
  stretch: [[0, 1], [380, 0.982], [800, 1.012], [1400, 1]],
  brows: [[0, 0], [380, -0.1], [860, 0.45], [1800, 0.2]],
  smile: [[0, 0], [420, 0], [700, 1]],
  joy: [[0, 0], [460, 0], [900, 1]],
};

const UP = 1750;
const DOWN = 2190;
/** The goal is reached: the second eye is painted, the doll sees it, gives a small hop and smiles. */
export const celebrate: Act = {
  ground: [[0, 0], [300, 1]],
  secondEye: [[0, 0], [350, 0], [900, 1]],
  brows: [[0, 0], [350, 0], [900, 0.6], [1500, 0.35], [UP, 0.6], [3200, 0.4], [4600, 0]],
  blink: [[0, 0], ...blink(1000)],
  faceY: [[0, 0], [420, 0], [900, -0.2], [1350, 0], [UP - 120, 0.28], [UP + 170, -0.35], [DOWN + 130, 0.2], [DOWN + 600, -0.18], [4600, 0]],
  stretch: [[0, 1], [450, 1], [950, 1.018], [1330, 1], [UP - 130, 0.94], [UP + 30, 1.035], [UP + 220, 1.005], [DOWN, 1.02], [DOWN + 120, 0.95], [DOWN + 390, 1.012], [DOWN + 700, 1]],
  lift: [[0, 0], [UP - 10, 0], ...flight(UP, DOWN, 0.1), [DOWN + 10, 0]],
  smile: [[0, 0], [UP - 200, 0], [UP + 90, 1], [4100, 1], [4480, 0]],
  joy: [[0, 0], [UP - 150, 0], [UP + 350, 1]],
  tilt: [[0, 0], [DOWN + 200, 0], [DOWN + 620, -2.4], ...swings(DOWN + 1140, 3.6, 540, 0.5, 3)],
  faceX: [[0, 0], [DOWN + 280, 0], [DOWN + 710, -0.14], ...swings(DOWN + 1240, 0.22, 540, 0.45, 3)],
};

export const lengthOf = (act: Act): number => Math.max(...Object.values(act).map((keys) => keys[keys.length - 1][0]));

/**
 * `next`, with every other joint held where `act` left it. When the system draws a screen again (another theme or text
 * size), a joint that nothing drives falls back to its value from before the act.
 */
export function after(act: Act, next: Act): Act {
  const held = (Object.entries(act) as [Joint, Key[]][]).map(([joint, keys]) => {
    const last = keys[keys.length - 1][1];
    return [joint, [[0, last], [lengthOf(next), last]]];
  });
  return { ...(Object.fromEntries(held) as Act), ...next };
}
