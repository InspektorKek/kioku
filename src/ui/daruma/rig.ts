import { Animated } from 'react-native';

import { curve, type Key } from './curve';
import { lengthOf, REST, type Act, type Joint } from './acts';

export type Rig = Record<Joint, Animated.Value>;

export function createRig(): Rig {
  return Object.fromEntries(Object.entries(REST).map(([joint, value]) => [joint, new Animated.Value(value)])) as Rig;
}

/** An animation needs some distance between its ends, also when an act ends where it began. Too small to see. */
const HAIR = 1e-4;

/** Plays an act from its first pose and returns how to stop it. All joints share one clock, so they stay together. */
export function play(rig: Rig, act: Act, onEnd?: () => void): () => void {
  const duration = lengthOf(act);
  const animation = Animated.parallel(
    (Object.entries(act) as [Joint, Key[]][]).map(([joint, keys]) => {
      const at = curve(keys);
      const start = keys[0][1];
      // The system reads the whole curve once, as an easing, and draws it without JavaScript. At the end it sets
      // `toValue` itself, so that must be the last pose.
      const way = keys[keys.length - 1][1] - start || HAIR;
      rig[joint].setValue(start);
      return Animated.timing(rig[joint], { toValue: start + way, duration, easing: (t) => (at(t * duration) - start) / way, useNativeDriver: true });
    }),
  );
  animation.start(({ finished }) => finished && onEnd?.());
  return () => animation.stop();
}

/** The last pose of an act, without motion. */
export function pose(rig: Rig, act: Act): void {
  for (const [joint, keys] of Object.entries(act) as [Joint, Key[]][]) rig[joint].setValue(keys[keys.length - 1][1]);
}
