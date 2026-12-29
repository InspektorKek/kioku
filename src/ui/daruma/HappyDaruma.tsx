import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { after, celebrate, idle } from './acts';
import { Daruma } from './Daruma';
import { createRig, play, pose } from './rig';

const gladIdle = after(celebrate, idle);

/** A goal is reached: the doll gets its second eye, is glad about it and stays alive on the screen. */
export function HappyDaruma({ size }: { size: number }) {
  const [rig] = useState(createRig);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    const wait = () => {
      if (!cancelled) stop = play(rig, gladIdle, wait);
    };
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (cancelled) return;
      if (still) pose(rig, celebrate);
      else stop = play(rig, celebrate, wait);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [shown, rig]);

  return <Daruma rig={rig} size={size} onReady={() => setShown(true)} />;
}
