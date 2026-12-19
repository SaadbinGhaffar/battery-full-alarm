/**
 * The star of the app: a blob of jelly filled up to the battery level. Poke it,
 * hold it, tilt or shake the phone, and it wobbles like the real thing.
 *
 * Everything moves on the UI thread (tankPhysics) and is drawn in one GPU pass
 * (tankShader), so it stays smooth while the app is busy.
 */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import Animated, {
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import { jellies } from '../../theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { hapticPoke } from './haptics';
import { RESTING, createTankState, poke, step } from './tankPhysics';
import { TANK_EXTENT, TANK_SHADER } from './tankShader';

const effect = Skia.RuntimeEffect.Make(TANK_SHADER);
/**
 * Seconds between frames while resting. Android answers fewer frames by lowering
 * the screen's refresh rate, so this ends up at 30 to 60 fps. That's plenty for
 * slow breathing, but rising bubbles (charging) look better at the full rate.
 */
const REST_FRAME = 0.0155;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Copies the accelerometer into `gravity`. Mounted only while it's needed. */
function Gravity({ gravity }) {
  const { sensor } = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 20 });
  useAnimatedReaction(
    () => sensor.get(),
    (reading) => gravity.set({ x: reading.x, y: reading.y })
  );
  useEffect(() => () => gravity.set(null), [gravity]);
  return null;
}

function toUniforms(s, size, bubbles, colors) {
  'worklet';
  return {
    size: [size, size],
    time: s.time,
    level: Math.max(0, Math.min(1, s.level)),
    tilt: s.tilt,
    slosh: s.slosh,
    bubbles,
    offset: [s.x, s.y],
    modesA: [s.a[0], s.b[0], s.a[1], s.b[1]],
    modesB: [s.a[2], s.b[2], s.a[3], s.b[3]],
    ...colors,
  };
}

/**
 * `jelly` colors the filling and `size` is the jelly's width. `lively` makes it
 * ring like a bell (alarms); `paused` freezes it while something covers it, and
 * `gentle` saves power on a screen that stays open for hours.
 * `children` float in the middle (usually the percentage).
 */
export default function JellyTank({ percent = 0, jelly, size = 260, charging = false, lively = false, paused = false, gentle = false, children }) {
  const still = useReducedMotion();
  const canvas = Math.round(size * TANK_EXTENT);
  const margin = (canvas - size) / 2;
  const level = Math.max(0, Math.min(100, percent)) / 100;
  const colors = useMemo(() => {
    const { light, base, deep } = jellies[jelly];
    return { light: rgb(light), base: rgb(base), deep: rgb(deep) };
  }, [jelly]);

  const state = useSharedValue(createTankState(still ? level : 0));
  const finger = useSharedValue(null);
  const gravity = useSharedValue(null);
  const nudge = useSharedValue({ x: 0, y: 0 });
  const uniforms = useSharedValue(toUniforms(createTankState(still ? level : 0), canvas, charging ? 1 : 0, colors));
  const bubbles = charging ? 1 : 0;

  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    const s = state.get();
    s.pending += (timeSincePreviousFrame ?? 8) / 1000;
    if (s.resting && (gentle || !charging) && s.pending < REST_FRAME) return;
    const motion = step(s, s.pending, {
      level,
      finger: finger.get(),
      gravity: gravity.get(),
      calm: charging || lively ? 1.5 : 1,
      alarm: lively,
    });
    s.pending = 0;
    const resting = motion < RESTING && !finger.get();
    uniforms.set(toUniforms(s, canvas, bubbles, colors));
    if (!resting) nudge.set({ x: s.x, y: s.y });
    else if (!s.resting) nudge.set({ x: 0, y: 0 });
    s.resting = resting;
  }, false);

  const running = !still && !paused;
  useEffect(() => {
    frame.setActive(running);
    return () => frame.setActive(false);
  }, [frame, running]);

  // With "reduce motion" nothing moves: show the new state right away.
  useEffect(() => {
    if (still) uniforms.set(toUniforms(createTankState(level), canvas, bubbles, colors));
  }, [still, level, canvas, bubbles, colors, uniforms]);

  // A new percent, charger or color gives it a nudge.
  useEffect(() => {
    if (still) return;
    scheduleOnUI(() => {
      'worklet';
      poke(state.get(), 0.2, 1, 0.9);
    });
  }, [percent, charging, jelly, still, state]);

  // The number rides on the jelly, as if set into it.
  const ride = useAnimatedStyle(() => {
    const { x, y } = nudge.get();
    return {
      transform: [{ translateX: x * size * 0.7 }, { translateY: y * size * 0.7 }, { scaleX: 1 - y * 1.6 }, { scaleY: 1 + y * 1.6 }],
    };
  });

  const toJelly = (e) => ({
    x: (e.nativeEvent.locationX / size) * 2 - 1,
    y: (e.nativeEvent.locationY / size) * 2 - 1,
  });
  const onTouchStart = (e) => {
    if (still) return;
    const at = toJelly(e);
    if (Math.hypot(at.x, at.y) > 1.08) return;
    hapticPoke();
    scheduleOnUI(() => {
      'worklet';
      finger.set(at);
      poke(state.get(), at.x, at.y, 0.8);
    });
  };
  const onTouchMove = (e) => {
    if (finger.get()) finger.set(toJelly(e));
  };
  const onTouchEnd = () => finger.set(null);

  return (
    <View
      style={{ width: size, height: size }}
      onStartShouldSetResponder={() => true} // a poke isn't a tap on whatever is behind
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {running && <Gravity gravity={gravity} />}
      {/* Overhangs the jelly on every side, so it must never catch touches. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -margin, top: -margin, width: canvas, height: canvas }}>
        <Canvas style={styles.canvas}>
          <Fill>
            <Shader source={effect} uniforms={uniforms} />
          </Fill>
        </Canvas>
      </View>
      <Animated.View pointerEvents="none" style={[styles.content, ride]}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1 },
  content: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
