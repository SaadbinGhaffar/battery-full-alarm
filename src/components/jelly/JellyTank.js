/**
 * The star of the app: a wobbly jelly bubble filled with liquid up to the
 * battery level. The surface rolls in two waves, bubbles rise while charging,
 * the whole thing breathes, and poking it makes it jiggle.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { jellies } from '../../theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { sway, useLoop, useWobble } from './motion';

/** Irregular closed blob, 0–100 on both axes. Rotating it makes the gooey rim. */
const BLOB = 'M47 4C64-1 80 9 90 24s10 30 3 47-24 28-42 26S13 90 5 72 2 41 12 25 31 8 47 4Z';

const BUBBLES = [
  { x: 0.24, size: 0.05, duration: 3400, delay: 0 },
  { x: 0.4, size: 0.035, duration: 2600, delay: 900 },
  { x: 0.56, size: 0.06, duration: 3900, delay: 400 },
  { x: 0.7, size: 0.04, duration: 3000, delay: 1500 },
  { x: 0.8, size: 0.03, duration: 2400, delay: 600 },
];

/** Two full waves across 2 × size, so shifting by one size loops seamlessly. */
function wavePath(size, height) {
  const half = size / 2;
  let d = `M0 ${height / 2}`;
  for (let i = 0; i < 5; i += 1) {
    const x = i * half;
    const peak = i % 2 === 0 ? 0 : height;
    d += ` C${x + half * 0.36} ${peak} ${x + half * 0.64} ${peak} ${x + half} ${height / 2}`;
  }
  return `${d} V${height + 2} H0 Z`;
}

function Wave({ size, height, color, opacity, duration, reverse }) {
  const loop = useLoop(duration);
  const translateX = loop.interpolate({ inputRange: [0, 1], outputRange: reverse ? [-size, 0] : [0, -size] });
  const d = useMemo(() => wavePath(size, height), [size, height]);
  return (
    <Animated.View style={[styles.wave, { top: -height + 1, transform: [{ translateX }] }]}>
      <Svg width={size * 2.5} height={height + 2}>
        <Path d={d} fill={color} fillOpacity={opacity} />
      </Svg>
    </Animated.View>
  );
}

function Bubble({ size, bubble, rise }) {
  const loop = useLoop(bubble.duration, { delay: bubble.delay });
  const d = size * bubble.size;
  return (
    <Animated.View
      style={[
        styles.bubble,
        {
          left: size * bubble.x,
          width: d,
          height: d,
          borderRadius: d,
          opacity: loop.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 0.75, 0.6, 0] }),
          transform: [
            { translateY: loop.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) },
            { translateX: sway(loop, d * 0.6, { cycles: 2 }) },
          ],
        },
      ]}
    />
  );
}

function Rim({ size, color, opacity, duration, reverse, scale }) {
  const loop = useLoop(duration);
  const rotate = loop.interpolate({ inputRange: [0, 1], outputRange: reverse ? ['360deg', '0deg'] : ['0deg', '360deg'] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }, { scale }] }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={BLOB} fill={color} fillOpacity={opacity} />
      </Svg>
    </Animated.View>
  );
}

/**
 * `jelly` colors the liquid. `lively` speeds everything up (alarms).
 * `children` float in the middle (usually the percentage).
 */
export default function JellyTank({ percent = 0, jelly, size = 260, charging = false, lively = false, children }) {
  const reduceMotion = useReducedMotion();
  const color = jellies[jelly];
  const body = size * 0.86;
  const waveH = body * 0.075;
  const level = Math.max(0, Math.min(100, percent)) / 100;

  // Liquid height, as the distance from the top of the bubble.
  const surface = body * (1 - level * 0.92) - (level > 0 ? 0 : -waveH);
  const y = useState(() => new Animated.Value(body))[0];
  useEffect(() => {
    if (reduceMotion) {
      y.setValue(surface);
      return;
    }
    Animated.spring(y, { toValue: surface, friction: 4, tension: 14, useNativeDriver: true }).start();
  }, [surface, reduceMotion, y]);

  const { transform: wobble, jiggle } = useWobble(`${percent}-${charging}-${jelly}`, 0.1);
  const breath = useLoop(lively ? 900 : charging ? 2600 : 4600);
  const swell = lively ? 0.05 : 0.022;

  return (
    <Pressable onPress={jiggle} accessible={false} style={{ width: size, height: size }}>
      <Animated.View style={[styles.fill, { transform: wobble }]}>
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [
                { scaleX: sway(breath, swell, { offset: 1 }) },
                { scaleY: sway(breath, swell, { offset: 1, phase: 0.5 }) },
                { rotate: breath.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: ['0deg', '1.5deg', '-1.5deg', '0deg'] }) },
              ],
            },
          ]}
        >
          <Rim size={size} color={color.base} opacity={0.22} duration={lively ? 5000 : 17000} scale={1.06} />
          <Rim size={size} color={color.light} opacity={0.2} duration={lively ? 4000 : 13000} scale={1} reverse />

          <View style={[styles.body, { width: body, height: body, borderRadius: body / 2, boxShadow: `0px 14px 40px ${color.glow}` }]}>
            <Animated.View style={[styles.liquid, { height: body * 1.3, transform: [{ translateY: y }] }]}>
              <Wave size={body} height={waveH} color={color.light} opacity={0.55} duration={lively ? 1600 : 4300} reverse />
              <Wave size={body} height={waveH * 0.8} color={color.base} opacity={1} duration={lively ? 1200 : 3100} />
              <View
                style={[styles.fill, { backgroundColor: color.base, backgroundImage: `linear-gradient(180deg, ${color.base} 0%, ${color.deep} 75%)` }]}
              />
            </Animated.View>
            {charging &&
              !reduceMotion &&
              BUBBLES.map((b) => <Bubble key={b.x} size={body} bubble={b} rise={body * Math.max(0.12, level * 0.85)} />)}
          </View>

          {/* Glass: rim light and reflections, above the liquid */}
          <View
            pointerEvents="none"
            style={[styles.glass, { width: body, height: body, borderRadius: body / 2, top: (size - body) / 2, left: (size - body) / 2 }]}
          >
            <Svg width={body} height={body} viewBox="0 0 100 100">
              <Path d="M11 37A41 41 0 0 1 34 12.200" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={5} strokeLinecap="round" fill="none" />
              <Path d="M43 9.600A41 41 0 0 1 46 9.200" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={5} strokeLinecap="round" />
              <Path d="M87.500 67A41 41 0 0 1 72 85" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={3.500} strokeLinecap="round" fill="none" />
            </Svg>
          </View>
        </Animated.View>
      </Animated.View>
      <View pointerEvents="none" style={styles.content}>
        {children}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  body: { overflow: 'hidden', backgroundColor: 'rgba(30, 8, 70, 0.62)' },
  liquid: { position: 'absolute', left: 0, right: 0, top: 0 },
  wave: { position: 'absolute', left: 0 },
  bubble: { position: 'absolute', bottom: '6%', backgroundColor: 'rgba(255, 255, 255, 0.65)' },
  glass: {
    position: 'absolute',
    boxShadow: 'inset 0px 4px 12px rgba(255, 255, 255, 0.55), inset 0px -14px 28px rgba(255, 255, 255, 0.16), inset 0px 0px 3px rgba(255, 255, 255, 0.8)',
  },
  content: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
