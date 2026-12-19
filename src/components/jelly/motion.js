/**
 * The jelly physics. Everything squashes and stretches: when something gets
 * wider it gets shorter, and soft springs let it overshoot and wobble to rest.
 * All of it runs on the native driver and holds still with "reduce motion".
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';

const useValue = (initial) => useState(() => new Animated.Value(initial))[0];

/** Squash-and-stretch transform for a value resting at 0. */
export function squash(value, amount = 0.1) {
  return [
    { scaleX: value.interpolate({ inputRange: [-1, 1], outputRange: [1 - amount, 1 + amount] }) },
    { scaleY: value.interpolate({ inputRange: [-1, 1], outputRange: [1 + amount, 1 - amount] }) },
  ];
}

/** Press feedback: squish under the finger, then wobble back on release. */
export function useSquish(amount = 0.09) {
  const reduceMotion = useReducedMotion();
  const value = useValue(0);
  const transform = useMemo(() => squash(value, amount), [value, amount]);

  const onPressIn = useCallback(() => {
    if (reduceMotion) return;
    Animated.spring(value, { toValue: 1, friction: 6, tension: 260, useNativeDriver: true }).start();
  }, [reduceMotion, value]);
  const onPressOut = useCallback(() => {
    Animated.spring(value, { toValue: 0, friction: 2.6, tension: 170, useNativeDriver: true }).start();
  }, [value]);

  return { transform, onPressIn, onPressOut };
}

/** A wobble you can set off: `jiggle()`, or automatically when `trigger` changes. */
export function useWobble(trigger, amount = 0.12) {
  const reduceMotion = useReducedMotion();
  const value = useValue(0);
  const transform = useMemo(() => squash(value, amount), [value, amount]);

  const jiggle = useCallback(() => {
    if (reduceMotion) return;
    value.setValue(0.9);
    Animated.spring(value, { toValue: 0, friction: 2.2, tension: 90, useNativeDriver: true }).start();
  }, [reduceMotion, value]);

  const previous = useRef(trigger);
  useEffect(() => {
    if (previous.current === trigger) return;
    previous.current = trigger;
    jiggle();
  }, [trigger, jiggle]);

  return { transform, jiggle };
}

/** Pop into existence with a bounce, each time `active` becomes true. */
export function usePop({ active = true, delay = 0 } = {}) {
  const reduceMotion = useReducedMotion();
  const value = useValue(0);

  useEffect(() => {
    if (!active) return undefined;
    if (reduceMotion) {
      value.setValue(1);
      return undefined;
    }
    value.setValue(0);
    const animation = Animated.spring(value, { toValue: 1, delay, friction: 4.5, tension: 70, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [active, delay, reduceMotion, value]);

  // Past 1 (the overshoot) width and height part ways: that's the jelly.
  return useMemo(
    () => ({
      opacity: value.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
      transform: [
        { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [36, 0], extrapolateRight: 'clamp' }) },
        { scaleX: value.interpolate({ inputRange: [0, 1, 1.5], outputRange: [0.82, 1, 1.12] }) },
        { scaleY: value.interpolate({ inputRange: [0, 1, 1.5], outputRange: [0.7, 1, 0.84] }) },
      ],
    }),
    [value]
  );
}

/** An endless 0 → 1 loop. Rests at 0 when `running` is false. */
export function useLoop(duration, { running = true, delay = 0 } = {}) {
  const reduceMotion = useReducedMotion();
  const value = useValue(0);
  useEffect(() => {
    value.setValue(0);
    if (!running || reduceMotion) return undefined;
    let loop;
    const timer = setTimeout(() => {
      loop = Animated.loop(
        Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true })
      );
      loop.start();
    }, delay);
    return () => {
      clearTimeout(timer);
      loop?.stop();
    };
  }, [duration, running, delay, reduceMotion, value]);
  return value;
}

const STEPS = 16;
const INPUT = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

/** Map a 0 → 1 loop onto a sine wave between -amount and +amount. */
export function sway(value, amount, { phase = 0, offset = 0, cycles = 1 } = {}) {
  return value.interpolate({
    inputRange: INPUT,
    outputRange: INPUT.map((t) => offset + amount * Math.sin((t * cycles + phase) * 2 * Math.PI)),
  });
}
