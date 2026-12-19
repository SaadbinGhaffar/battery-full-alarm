/** The jelly building blocks: the glossy body, buttons, cards and icon blobs. */
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, glassSurface, jellies, jellySurface, radius, spacing, type } from '../../theme';
import { useFlavor } from '../../hooks/useFlavor';
import Icon from './Icon';
import { usePop, useSquish } from './motion';

/** The wet reflection across the top of a jelly. */
export function Gloss({ strength = 0.5 }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.gloss, { backgroundImage: `linear-gradient(180deg, rgba(255,255,255,${strength}) 0%, rgba(255,255,255,0.02) 100%)` }]}
    />
  );
}

/**
 * Anything you can press. Squishes under the finger and wobbles on release.
 * `style` sizes and places it, `contentStyle` lays out the inside.
 */
export function JellyPressable({ jelly, glow, gloss = true, onPress, disabled, style, contentStyle, children, amount, ...rest }) {
  const { transform, onPressIn, onPressOut } = useSquish(amount);
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled} style={style} {...rest}>
      <Animated.View
        style={[styles.body, jelly ? jellySurface(jelly, { glow }) : glassSurface, contentStyle, disabled && styles.disabled, { transform }]}
      >
        {!!jelly && gloss && <Gloss />}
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
      amount={0.16}
      contentStyle={[styles.round, { width: size, height: size }]}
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
      <Gloss strength={0.45} />
      <Icon name={icon} size={size * 0.54} color={jellies[jelly].ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { borderRadius: radius.pill, overflow: 'hidden' },
  disabled: { opacity: 0.5 },
  gloss: { position: 'absolute', top: 3, left: '6%', right: '6%', height: '42%', borderRadius: radius.pill },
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
