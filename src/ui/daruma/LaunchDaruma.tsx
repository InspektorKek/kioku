import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';

import { colors } from '@/ui/theme';

import { greet, lengthOf } from './acts';
import { Daruma } from './Daruma';
import { createRig, play } from './rig';

/** The same as `imageWidth` of expo-splash-screen in app.json: the doll must not jump when it comes alive. */
const SIZE = 200;
/** The system screen fades into this one while the doll stands still: they do not look quite the same. */
export const HANDOVER = 180;

interface Props {
  /** It covers the system launch screen, which can go now. */
  onReady: () => void;
  /** The app under it is ready. */
  leaving: boolean;
}

/** Continues the still launch screen: the doll greets you to the end and fades. Touches go through to the app. */
export function LaunchDaruma({ onReady, leaving }: Props) {
  const [rig] = useState(createRig);
  const [opacity] = useState(() => new Animated.Value(1));
  const [shown, setShown] = useState(false);
  const [greeted, setGreeted] = useState(false);
  const [gone, setGone] = useState(false);

  // It starts at once and does not wait for the data, so opening the app takes no longer than it must.
  useEffect(() => {
    if (!shown) return;
    let stop: (() => void) | undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (cancelled) return;
      timers.push(setTimeout(() => setGreeted(true), HANDOVER + (still ? 0 : lengthOf(greet))));
      if (!still) timers.push(setTimeout(() => (stop = play(rig, greet)), HANDOVER));
    });
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      stop?.();
    };
  }, [shown, rig]);

  useEffect(() => {
    if (!leaving || !greeted) return;
    const fade = Animated.timing(opacity, { toValue: 0, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    fade.start(({ finished }) => finished && setGone(true));
    return () => fade.stop();
  }, [leaving, greeted, opacity]);

  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.cover, { opacity }]}>
      <Daruma
        rig={rig}
        size={SIZE}
        onReady={() => {
          setShown(true);
          onReady();
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.grouped },
});
