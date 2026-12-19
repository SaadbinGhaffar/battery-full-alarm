/** The jelly building blocks: the glossy body, buttons, cards and icon blobs. */
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, glassSurface, jellies, jellySurface, radius, spacing, type } from '../../theme';
import { useFlavor } from '../../hooks/useFlavor';
import Icon from './Icon';
import { hapticTap } from './haptics';
import { usePop, useSquish } from './motion';

/** Wet reflections: a soft sheen, plus the bright streak and drop the tank has. */
export function Gloss({ streak = true }) {
  return (
    <>
      <View pointerEvents="none" style={styles.sheen} />
      {streak && (
        <View pointerEvents="none" style={styles.streaks}>
          <View style={styles.streak} />
          <View style={styles.drop} />
        </View>
      )}
    </>
  );
}

/**
 * Anything you can press. Squishes under the finger and wobbles on release.
 * `haptic` is what you feel (null for nothing), `streak` the bright reflection,
 * for jellies with room above their label.
 * `style` sizes and places it, `contentStyle` lays out the inside.
 */
export function JellyPressable({ jelly, glow, gloss = true, streak = true, onPress, disabled, style, contentStyle, children, amount, haptic = hapticTap, ...rest }) {
  const { transform, onPressIn, onPressOut } = useSquish(amount);
  const pressIn = () => {
    haptic?.();
    onPressIn();
  };
  return (
    <Pressable onPress={onPress} onPressIn={pressIn} onPressOut={onPressOut} disabled={disabled} style={style} {...rest}>
      <Animated.View
        style={[styles.body, jelly ? jellySurface(jelly, { glow }) : glassSurface, contentStyle, disabled && styles.disabled, { transform }]}
      >
        {!!jelly && gloss && <Gloss streak={streak} />}
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Push button. `jelly` defaults to the chosen flavor; `quiet` is clear jelly. */
export function JellyButton({ label, icon, jelly, quiet = false, small = false, disabled, onPress, style, accessibilityLabel }) {
  const flavor = useFlavor();
  const name = quiet ? null : jelly ?? flavor.jelly;
  const ink = name ? jellies[name].ink : colors.text;
  return (
    <JellyPressable
      jelly={name}
      onPress={onPress}
      disabled={disabled}
      style={style}
      contentStyle={[styles.button, small && styles.buttonSmall]}
      streak={!small}
      hitSlop={small ? 6 : 0}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
    >
      {!!icon && <Icon name={icon} size={small ? 18 : 22} color={ink} />}
      {!!label && (
        <Text style={[small ? styles.labelSmall : styles.label, { color: ink }]} maxFontSizeMultiplier={1.2}>
          {label}
        </Text>
      )}
    </JellyPressable>
  );
}

/** Round icon-only button. */
export function JellyIconButton({ icon, onPress, jelly, size = 44, disabled, accessibilityLabel, style }) {
  return (
    <JellyPressable
      jelly={jelly}
      onPress={onPress}
      disabled={disabled}
      style={style}
      amount={0.13}
      contentStyle={[styles.round, { width: size, height: size }]}
      streak={false}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Icon name={icon} size={size * 0.5} color={jelly ? jellies[jelly].ink : colors.text} />
    </JellyPressable>
  );
}

/** Clear-jelly card that bounces in. Stagger a list with `delay` (ms). */
export function JellyCard({ children, style, delay = 0 }) {
  const pop = usePop({ delay });
  return <Animated.View style={[styles.card, glassSurface, style, pop]}>{children}</Animated.View>;
}

/** Small glossy blob holding an icon. */
export function IconBlob({ icon, jelly, size = 44 }) {
  return (
    <View style={[styles.round, styles.blob, jellySurface(jelly, { glow: false }), { width: size, height: size }]}>
      <Gloss streak={false} />
      <View style={styles.glint} />
      <Icon name={icon} size={size * 0.54} color={jellies[jelly].ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { borderRadius: radius.pill, overflow: 'hidden' },
  disabled: { opacity: 0.5 },
  sheen: {
    position: 'absolute',
    top: 2,
    left: '4%',
    right: '4%',
    height: '44%',
    borderRadius: radius.pill,
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.04) 100%)',
  },
  streaks: { position: 'absolute', top: 7, left: 20, flexDirection: 'row', gap: 5 },
  streak: { width: 34, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  drop: { width: 8, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  glint: { position: 'absolute', top: '13%', left: '24%', width: '26%', height: '9%', borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 60,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  buttonSmall: { minHeight: 42, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  label: { ...type.heading, textAlign: 'center' },
  labelSmall: { ...type.body, textAlign: 'center' },
  round: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  blob: { overflow: 'hidden' },
  card: { borderRadius: radius.lg, padding: spacing.lg },
});
