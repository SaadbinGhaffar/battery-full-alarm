/**
 * Jelly motion for buttons, cards and controls. Width and height wobble on two
 * springs with different speeds, so they drift out of step the way gel does
 * instead of scaling like a flat picture. All of it runs on the native driver
 * and holds still with "reduce motion". (The big tank has its own physics.)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';

const useValue = (initial) => useState(() => new Animated.Value(initial))[0];

const spring = (value, toValue, tension, friction) =>
  Animated.spring(value, { toValue, tension, friction, useNativeDriver: true });

/** Two springs resting at 0, and the squash-and-stretch they make. */
function useGel(amount) {
  const wide = useValue(0);
  const tall = useValue(0);
  const transform = useMemo(
    () => [
      { scaleX: wide.interpolate({ inputRange: [-1, 1], outputRange: [1 - amount, 1 + amount] }) },
      { scaleY: tall.interpolate({ inputRange: [-1, 1], outputRange: [1 + amount * 1.25, 1 - amount * 1.25] }) },
    ],
    [wide, tall, amount]
  );
  const settle = useCallback(() => {
    spring(wide, 0, 210, 2.7).start();
    spring(tall, 0, 330, 3.1).start();
  }, [wide, tall]);
  return { wide, tall, transform, settle };
}

/** Press feedback: sinks in under the finger, then wobbles free on release. */
export function useSquish(amount = 0.07) {
  const reduceMotion = useReducedMotion();
  const { wide, tall, transform, settle } = useGel(amount);
  const onPressIn = useCallback(() => {
    if (reduceMotion) return;
    spring(wide, 1, 420, 7).start();
    spring(tall, 1, 520, 7).start();
  }, [reduceMotion, wide, tall]);
  return { transform, onPressIn, onPressOut: settle };
}

/** Wobbles by itself each time `trigger` changes. */
export function useWobble(trigger, amount = 0.12) {
  const reduceMotion = useReducedMotion();
  const { wide, tall, transform, settle } = useGel(amount);
  const previous = useRef(trigger);
  useEffect(() => {
    if (previous.current === trigger) return;
    previous.current = trigger;
    if (reduceMotion) return;
    wide.setValue(0.9);
    tall.setValue(0.9);
    settle();
  }, [trigger, reduceMotion, wide, tall, settle]);
  return { transform };
}

/** Plop into place, each time `active` becomes true. */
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
    const animation = Animated.spring(value, { toValue: 1, delay, tension: 170, friction: 5.5, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [active, delay, reduceMotion, value]);

  // Past 1 (the overshoot) width and height part ways: that's the jelly.
  return useMemo(
    () => ({
      opacity: value.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }),
      transform: [
        { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [26, 0], extrapolateRight: 'clamp' }) },
        { scaleX: value.interpolate({ inputRange: [0, 1, 1.5], outputRange: [0.88, 1, 1.14] }) },
        { scaleY: value.interpolate({ inputRange: [0, 1, 1.5], outputRange: [0.78, 1, 0.82] }) },
      ],
    }),
    [value]
  );
}
