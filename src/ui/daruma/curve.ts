/** A moment and the value at it: milliseconds from the start of the act. */
export type Key = readonly [at: number, value: number];

/**
 * A smooth line through the keys. The speed never jumps at a key: a part slows down only where it turns back
 * or rests. Separate eased steps would stop at every key, which looks jerky. (Fritsch–Carlson, no overshoot.)
 */
export function curve(keys: readonly Key[]): (at: number) => number {
  const slope = keys.slice(1).map(([at, value], i) => (value - keys[i][1]) / (at - keys[i][0]));
  const speed = keys.map((_, i) => {
    const [before, after] = [slope[i - 1], slope[i]];
    if (before === undefined || after === undefined || before * after <= 0) return 0;
    const [left, right] = [keys[i][0] - keys[i - 1][0], keys[i + 1][0] - keys[i][0]];
    const [a, b] = [2 * right + left, right + 2 * left];
    return (a + b) / (a / before + b / after);
  });
  return (at) => {
    if (at <= keys[0][0]) return keys[0][1];
    const next = keys.findIndex((key) => key[0] > at);
    if (next === -1) return keys[keys.length - 1][1];
    const [from, start] = keys[next - 1];
    const [to, end] = keys[next];
    const span = to - from;
    const t = (at - from) / span;
    const rest = 1 - t;
    return (
      start * (1 + 2 * t) * rest * rest + speed[next - 1] * span * t * rest * rest +
      end * t * t * (3 - 2 * t) - speed[next] * span * t * t * rest
    );
  };
}

/** Swings around `middle`, each one smaller, until it rests there: a push that dies away. */
export function swings(at: number, first: number, half: number, keep: number, count: number, middle = 0): Key[] {
  const turns = Array.from({ length: count }, (_, i): Key => [at + i * half, middle + first * (-keep) ** i]);
  return [...turns, [at + count * half, middle]];
}

/** A throw: it leaves the ground at full speed and comes back at full speed. */
export function flight(from: number, to: number, height: number): Key[] {
  return Array.from({ length: 13 }, (_, i): Key => {
    const t = i / 12;
    return [from + t * (to - from), 4 * height * t * (1 - t)];
  });
}
