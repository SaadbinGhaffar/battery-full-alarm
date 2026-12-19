/**
 * Full-screen backdrop: a candy-night gradient with big soft blobs drifting and
 * morphing like a lava lamp. Render it behind the content; it never re-renders
 * with it. Holds still with "reduce motion".
 */
import React, { memo } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { colors, jellies } from '../../theme';
import { useFlavor } from '../../hooks/useFlavor';
import { useSvgId } from '../../hooks/useSvgId';
import { sway, useLoop } from './motion';

const SHAPES = [
  'M52 4C70 3 87 15 94 33s1 37-12 50-35 16-53 9S2 68 4 48 17 13 30 7s12-2 22-3Z',
  'M46 6c17-5 36 1 45 16s7 36-2 52-27 24-46 21S8 80 4 61s3-34 14-44S36 9 46 6Z',
];

// x / y / size are fractions of the screen; drift is how far each one wanders.
const BLOBS = [
  { x: -0.35, y: -0.08, size: 1.05, drift: 0.09, shape: 0, duration: 23000, opacity: 0.5 },
  { x: 0.5, y: 0.28, size: 0.85, drift: 0.12, shape: 1, duration: 29000, opacity: 0.42 },
  { x: -0.25, y: 0.68, size: 0.95, drift: 0.1, shape: 1, duration: 26000, opacity: 0.45 },
];

function Blob({ blob, color, width, height, fast }) {
  const id = useSvgId('blob');
  const loop = useLoop(fast ? blob.duration / 5 : blob.duration);
  const size = width * blob.size;
  const move = width * blob.drift;
  return (
    <Animated.View
      style={[
        styles.blob,
        {
          left: width * blob.x,
          top: height * blob.y,
          opacity: blob.opacity,
          transform: [
            { translateX: sway(loop, move) },
            { translateY: sway(loop, move, { phase: 0.25, cycles: 2 }) },
            { rotate: loop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
            { scaleX: sway(loop, 0.08, { offset: 1, cycles: 3 }) },
            { scaleY: sway(loop, 0.08, { offset: 1, cycles: 3, phase: 0.5 }) },
          ],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="40%" cy="35%" r="65%">
            <Stop offset="0" stopColor={color.base} stopOpacity="0.75" />
            <Stop offset="1" stopColor={color.deep} stopOpacity="0.4" />
          </RadialGradient>
        </Defs>
        <Path d={SHAPES[blob.shape]} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** `jelly` tints every blob (alarm screens); `fast` speeds the drift up; `plain` leaves only the gradient. */
function JellyScene({ jelly, fast = false, plain = false }) {
  const { width, height } = useWindowDimensions();
  const flavor = useFlavor();
  const [top, middle, bottom] = flavor.sky;
  return (
    <View
      pointerEvents="none"
      style={[styles.sky, { backgroundImage: `linear-gradient(165deg, ${top} 0%, ${middle} 60%, ${bottom} 100%)` }]}
    >
      {!plain &&
        BLOBS.map((blob, i) => (
          <Blob key={i} blob={blob} color={jellies[jelly ?? flavor.blobs[i]]} width={width} height={height} fast={fast} />
        ))}
      <View style={styles.veil} />
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: colors.night },
  blob: { position: 'absolute' },
  // Keeps white text readable wherever a blob wanders.
  veil: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(21, 7, 48, 0.45)' },
});

export default memo(JellyScene);
