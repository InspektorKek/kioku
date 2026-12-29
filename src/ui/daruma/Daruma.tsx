import { useRef } from 'react';
import { Animated, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { colors } from '@/ui/theme';

import type { Rig } from './rig';

/** Drawn by design/icons/daruma.py. Full pictures lie on the same square canvas, lids on a small one around the eye. */
const FULL = {
  shadow: require('./layers/shadow.png') as ImageSourcePropType,
  body: require('./layers/body.png') as ImageSourcePropType,
  face: require('./layers/face.png') as ImageSourcePropType,
  mouth: require('./layers/mouth.png') as ImageSourcePropType,
};
const LIDS = {
  blink: {
    upper: require('./layers/blink-upper.png') as ImageSourcePropType,
    upperRim: require('./layers/blink-upper-rim.png') as ImageSourcePropType,
    lower: require('./layers/blink-lower.png') as ImageSourcePropType,
    lowerRim: require('./layers/blink-lower-rim.png') as ImageSourcePropType,
    line: require('./layers/blink-line.png') as ImageSourcePropType,
    /** How far each lid waits outside the open eye. */
    away: [-170, 84],
  },
  smile: {
    upper: require('./layers/smile-upper.png') as ImageSourcePropType,
    upperRim: require('./layers/smile-upper-rim.png') as ImageSourcePropType,
    lower: require('./layers/smile-lower.png') as ImageSourcePropType,
    lowerRim: require('./layers/smile-lower-rim.png') as ImageSourcePropType,
    line: require('./layers/smile-line.png') as ImageSourcePropType,
    away: [-106, 132],
  },
} as const;
const EYES = {
  left: {
    x: 372,
    eye: require('./layers/eye-left.png') as ImageSourcePropType,
    pupil: require('./layers/pupil-left.png') as ImageSourcePropType,
    glint: require('./layers/glint-left.png') as ImageSourcePropType,
  },
  right: {
    x: 652,
    eye: require('./layers/eye-right.png') as ImageSourcePropType,
    pupil: require('./layers/pupil-right.png') as ImageSourcePropType,
    glint: require('./layers/glint-right.png') as ImageSourcePropType,
  },
};
const BROWS = {
  left: { source: require('./layers/brow-left.png') as ImageSourcePropType, x: 359, outward: -1 },
  right: { source: require('./layers/brow-right.png') as ImageSourcePropType, x: 665, outward: 1 },
};
const SHUTS = ['blink', 'smile'] as const;
const SIDES = ['left', 'right'] as const;
/** Full pictures, two brows, and for each eye three pictures and five for each way to shut it. */
const PICTURES = 4 + 2 + 2 * (3 + 2 * 5);

/** Units of the drawing. */
const CANVAS = 1024;
const EYE_Y = 530;
const EYE_RADIUS = 112;
/** The skin of the lids is cut a little outside the eye: skin on skin, so the cut cannot be seen. */
const SKIN_RADIUS = 135;
const LID_CANVAS = 400;
/** From here the lids have met and the drawn line with round ends takes their place. */
const SHUT = 0.97;

const pivot = (x: number, y: number) => ({ transformOrigin: [`${(x / CANVAS) * 100}%`, `${(y / CANVAS) * 100}%`, 0] });
const GROUND = pivot(512, 920);

interface Props {
  rig: Rig;
  size: number;
  /** Every layer is on screen: a still picture under this one can go. */
  onReady?: () => void;
}

/** The mascot. It only draws the rig; what moves is decided by whoever owns the rig. */
export function Daruma({ rig, size, onReady }: Props) {
  const loaded = useRef(0);
  const onLoad = () => {
    loaded.current += 1;
    if (loaded.current === PICTURES) onReady?.();
  };
  const unit = size / CANVAS;
  const share = (value: Animated.Value, distance: number) => Animated.multiply(value, distance * size);
  const degrees = (value: Animated.Value, times = 1) =>
    Animated.multiply(value, times).interpolate({ inputRange: [-180, 180], outputRange: ['-180deg', '180deg'] });
  const width = Animated.divide(1, rig.stretch);
  const roll = { translateX: share(rig.tilt, 0.006) };
  const height = rig.lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' });
  /** Nearer parts slide further, which gives the flat drawing depth. */
  const turned = (depth: number) => ({
    transform: [{ translateX: share(rig.faceX, 0.035 * depth) }, { translateY: share(rig.faceY, 0.035 * depth) }],
  });
  /** A round window on the drawing, with its content placed as if there were no window. */
  const windowOn = (x: number, radius: number) => {
    const [left, top, side] = [(x - radius) * unit, (EYE_Y - radius) * unit, 2 * radius * unit];
    return {
      hole: [styles.hole, { left, top, width: side, height: side, borderRadius: side / 2 }],
      content: { position: 'absolute' as const, left: -left, top: -top, width: size, height: size },
    };
  };

  const eye = (side: (typeof SIDES)[number]) => {
    const { x, eye: socket, pupil, glint } = EYES[side];
    const [ball, skin] = [windowOn(x, EYE_RADIUS), windowOn(x, SKIN_RADIUS)];
    const lidPlace = {
      position: 'absolute' as const,
      left: (x - LID_CANVAS / 2) * unit,
      top: (EYE_Y - LID_CANVAS / 2) * unit,
      width: LID_CANVAS * unit,
      height: LID_CANVAS * unit,
    };
    const lids = (rim: boolean) =>
      SHUTS.flatMap((shut) =>
        (['upper', 'lower'] as const).map((lid, index) => {
          const translateY = rig[shut].interpolate({ inputRange: [0, 1], outputRange: [LIDS[shut].away[index] * unit, 0], extrapolate: 'clamp' });
          return (
            <Animated.Image
              key={shut + lid}
              source={LIDS[shut][rim ? (`${lid}Rim` as const) : lid]}
              style={[lidPlace, { transform: [{ translateY }] }]}
              onLoadEnd={onLoad}
            />
          );
        }),
      );
    const met = (shut: (typeof SHUTS)[number]) =>
      rig[shut].interpolate({ inputRange: [SHUT - 0.001, SHUT], outputRange: [0, 1], extrapolate: 'clamp' });
    return (
      <View key={side} style={styles.layer}>
        <View style={ball.hole}>
          <View style={ball.content}>
            <Animated.Image source={socket} style={styles.layer} onLoadEnd={onLoad} />
            <Animated.View style={[styles.layer, { transform: [{ translateX: share(rig.lookX, 0.025) }] }]}>
              <Animated.View style={[styles.layer, pivot(x, EYE_Y), side === 'right' && { transform: [{ scale: rig.secondEye }] }]}>
                <Animated.Image source={pupil} style={styles.layer} onLoadEnd={onLoad} />
                <Animated.Image source={glint} style={styles.layer} onLoadEnd={onLoad} />
              </Animated.View>
            </Animated.View>
            {lids(true)}
          </View>
        </View>
        <View style={skin.hole}>
          <View style={skin.content}>{lids(false)}</View>
          {SHUTS.map((shut) => (
            <Animated.View key={shut} style={[styles.layer, styles.skin, { opacity: met(shut) }]} />
          ))}
        </View>
        {SHUTS.map((shut) => (
          <Animated.Image key={shut} source={LIDS[shut].line} style={[lidPlace, { opacity: met(shut) }]} onLoadEnd={onLoad} />
        ))}
      </View>
    );
  };
  const brow = (side: (typeof SIDES)[number]) => {
    const { source, x, outward } = BROWS[side];
    const transform = [{ translateY: share(rig.brows, -0.035) }, { rotate: degrees(rig.brows, outward * 8) }];
    return <Animated.Image key={side} source={source} style={[styles.layer, pivot(x, 350), { transform }]} onLoadEnd={onLoad} />;
  };

  return (
    <View style={{ width: size, height: size }} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.Image
        source={FULL.shadow}
        style={[styles.layer, pivot(512, 924), { opacity: Animated.multiply(rig.ground, height), transform: [roll, { scale: height }] }]}
        onLoadEnd={onLoad}
      />
      <Animated.View
        style={[
          styles.layer,
          GROUND,
          { transform: [roll, { translateY: share(rig.lift, -1) }, { rotate: degrees(rig.tilt) }, { scaleX: width }, { scaleY: rig.stretch }] },
        ]}
      >
        <Animated.Image source={FULL.body} style={styles.layer} onLoadEnd={onLoad} />
        <Animated.Image source={FULL.face} style={[styles.layer, turned(1)]} onLoadEnd={onLoad} />
        <Animated.View style={[styles.layer, turned(1.6)]}>
          {SIDES.map(eye)}
          <Animated.Image source={FULL.mouth} style={[styles.layer, { opacity: rig.joy }]} onLoadEnd={onLoad} />
        </Animated.View>
        <Animated.View style={[styles.layer, turned(1.9)]}>{SIDES.map(brow)}</Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', width: '100%', height: '100%' },
  hole: { position: 'absolute', overflow: 'hidden' },
  skin: { backgroundColor: colors.darumaSkin },
});
