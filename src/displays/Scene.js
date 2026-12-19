/**
 * Runs one of the scene shaders. Everything happens on the UI thread and the
 * GPU; React only passes the battery level in.
 *
 * Scenes may stay on for hours, so they save power: about 30 frames a second,
 * and soft scenes are drawn smaller (`shrink`) and scaled up.
 */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Fill, Path, Shader, Skia } from '@shopify/react-native-skia';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { useReducedMotion } from '../hooks/useReducedMotion';
import { jellies } from '../theme';

const FRAME = 0.03; // seconds between frames
const STILL_TIME = 14; // the moment shown when nothing may move
const NO_TAP = { x: 0, y: 0, at: -100 };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// Compiled on first use, then kept.
const effects = new Map();
function compile(source) {
  if (!effects.has(source)) effects.set(source, Skia.RuntimeEffect.Make(source));
  return effects.get(source);
}

function toUniforms(time, level, fixed, tap) {
  'worklet';
  return { ...fixed, time, level, tap: [tap.x, tap.y, time - tap.at] };
}

/**
 * `width` and `height` in dp. `shape` is a path to fill instead of the whole
 * area, and `extra` holds uniforms only that shader has (keep it memoized).
 */
export default function Scene({ source, width, height, percent, charging, jelly, active, shrink = 1, shape, extra }) {
  const still = useReducedMotion();
  const running = active && !still;
  const level = Math.max(0, Math.min(100, percent ?? 0)) / 100;
  const w = width / shrink;
  const h = height / shrink;

  const fixed = useMemo(() => {
    const { light, base, deep } = jellies[jelly];
    return { size: [w, h], power: charging ? 1 : 0, light: rgb(light), base: rgb(base), deep: rgb(deep), ...extra };
  }, [w, h, charging, jelly, extra]);

  const state = useSharedValue({ time: STILL_TIME, level, pending: 0 });
  const tap = useSharedValue(NO_TAP);
  const uniforms = useSharedValue(toUniforms(STILL_TIME, level, fixed, NO_TAP));

  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    const s = state.get();
    s.pending += Math.min((timeSincePreviousFrame ?? 16) / 1000, 0.1);
    if (s.pending < FRAME) return;
    s.time += s.pending;
    s.level += (level - s.level) * (1 - Math.exp(-s.pending * 2.2)); // glide to the new level
    s.pending = 0;
    uniforms.set(toUniforms(s.time, s.level, fixed, tap.get()));
  }, false);

  useEffect(() => {
    frame.setActive(running);
    return () => frame.setActive(false);
  }, [frame, running]);

  // Not moving: show the current level right away.
  useEffect(() => {
    if (!running) uniforms.set(toUniforms(state.get().time, level, fixed, NO_TAP));
  }, [running, level, fixed, state, uniforms]);

  const onTouchStart = (e) => {
    const { locationX, locationY } = e.nativeEvent;
    tap.set({ x: (locationX - width / 2) / width, y: (locationY - height / 2) / width, at: state.get().time });
  };

  const shader = <Shader source={compile(source)} uniforms={uniforms} />;
  return (
    <View style={{ width, height }} onTouchStart={onTouchStart}>
      <View pointerEvents="none" style={[styles.canvas, { width: w, height: h, transform: [{ scale: shrink }] }]}>
        <Canvas style={styles.fill}>{shape ? <Path path={shape}>{shader}</Path> : <Fill>{shader}</Fill>}</Canvas>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  fill: { flex: 1 },
});
