/** Jelly form controls: switch, segmented picker, stepper, and settings rows. */
import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, glassSurface, jellies, jellySurface, radius, spacing, type } from '../../theme';
import { useFlavor } from '../../hooks/useFlavor';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Gloss, JellyButton, JellyIconButton } from './Jelly';

/** Spring towards `target`; returns the value and how far it still has to go. */
function useGooey(target) {
  const reduceMotion = useReducedMotion();
  const [lead] = useState(() => new Animated.Value(target)); // arrives first
  const [trail] = useState(() => new Animated.Value(target)); // catches up
  useEffect(() => {
    if (reduceMotion) {
      lead.setValue(target);
      trail.setValue(target);
      return;
    }
    Animated.parallel([
      Animated.spring(lead, { toValue: target, friction: 6, tension: 130, useNativeDriver: true }),
      Animated.spring(trail, { toValue: target, friction: 5, tension: 60, useNativeDriver: true }),
    ]).start();
  }, [target, reduceMotion, lead, trail]);
  return { lead, trail };
}

const KNOB = 28;
const TRAVEL = 26;

export function JellySwitch({ value, onValueChange, accessibilityLabel }) {
  const flavor = useFlavor();
  const { lead, trail } = useGooey(value ? 1 : 0);
  const x = trail.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] });
  // The gap between the two springs stretches the knob as it travels.
  const gap = Animated.subtract(lead, trail);
  const scaleX = gap.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.7, 1, 1.7] });
  const scaleY = gap.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.65, 1, 0.65] });
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      style={[styles.track, value ? jellySurface(flavor.jelly, { glow: false }) : styles.trackOff]}
    >
      <Animated.View style={[styles.knob, { transform: [{ translateX: x }, { scaleX }, { scaleY }] }]} />
    </Pressable>
  );
}

/** Pick one of a few. The jelly marker stretches across to the new choice. */
export function JellySegments({ options, value, onChange, accessibilityLabel }) {
  const flavor = useFlavor();
  const [width, setWidth] = useState(0);
  const index = options.findIndex((o) => o.key === value);
  const { lead, trail } = useGooey(Math.max(0, index));
  const cell = width / options.length;
  const gap = Animated.subtract(lead, trail);
  return (
    <View
      style={styles.segments}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - spacing.xs * 2)}
    >
      {width > 0 && index >= 0 && (
        <Animated.View
          style={[
            styles.marker,
            jellySurface(flavor.jelly, { glow: false }),
            {
              width: cell,
              transform: [
                { translateX: Animated.multiply(trail, cell) },
                { scaleX: gap.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.35, 1, 1.35] }) },
                { scaleY: gap.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.75, 1, 0.75] }) },
              ],
            },
          ]}
        >
          <Gloss />
        </Animated.View>
      )}
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={styles.segment}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
          >
            <Text
              style={[styles.segmentText, { color: selected ? jellies[flavor.jelly].ink : colors.textDim }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---- Settings rows -----------------------------------------------------------

export function Section({ title, children }) {
  const rows = React.Children.toArray(children);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={[styles.group, glassSurface]}>
        {rows.map((row, i) => (
          <View key={row.key ?? i} style={i > 0 && styles.divider}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Title + subtitle on the left, any control on the right. */
export function Row({ title, subtitle, children }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.rowSubtitle}>{subtitle}</Text>}
      </View>
      {children}
    </View>
  );
}

export function ToggleRow({ title, subtitle, value, onChange }) {
  return (
    <Row title={title} subtitle={subtitle}>
      <JellySwitch value={value} onValueChange={onChange} accessibilityLabel={title} />
    </Row>
  );
}

export function ButtonRow({ title, subtitle, label, onPress }) {
  return (
    <Row title={title} subtitle={subtitle}>
      <JellyButton small quiet label={label} onPress={onPress} accessibilityLabel={`${title}: ${label}`} />
    </Row>
  );
}

/**
 * Number with minus / plus buttons. Clamped to [min, max], or wraps around with
 * `wrap` (hours of the day). `format` renders the value.
 */
export function StepperRow({ title, subtitle, value, min, max, step = 1, wrap = false, format = String, onChange }) {
  const move = (delta) => {
    let next = value + delta;
    if (wrap) next = next > max ? min : next < min ? max : next;
    onChange(Math.min(max, Math.max(min, next)));
  };
  return (
    <Row title={title} subtitle={subtitle}>
      <View style={styles.stepper}>
        <JellyIconButton icon="minus" size={40} disabled={!wrap && value <= min} onPress={() => move(-step)} accessibilityLabel={`Decrease ${title}`} />
        <Text style={styles.stepValue} maxFontSizeMultiplier={1.2}>
          {format(value)}
        </Text>
        <JellyIconButton icon="plus" size={40} disabled={!wrap && value >= max} onPress={() => move(step)} accessibilityLabel={`Increase ${title}`} />
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  track: { width: 62, height: 36, borderRadius: radius.pill, padding: 4, justifyContent: 'center' },
  trackOff: { backgroundColor: colors.well, boxShadow: 'inset 0px 2px 6px rgba(0, 0, 0, 0.45), inset 0px -1px 2px rgba(255, 255, 255, 0.18)' },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: 'inset 0px -4px 6px rgba(90, 50, 150, 0.28), 0px 2px 6px rgba(20, 0, 50, 0.4)',
  },

  segments: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.well,
    boxShadow: 'inset 0px 2px 6px rgba(0, 0, 0, 0.35)',
  },
  marker: { position: 'absolute', top: spacing.xs, bottom: spacing.xs, left: spacing.xs, borderRadius: radius.pill, overflow: 'hidden' },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  segmentText: { ...type.body },

  section: { marginTop: spacing.xl },
  sectionTitle: { ...type.heading, color: colors.text, marginBottom: spacing.sm, marginLeft: spacing.sm },
  group: { borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, minHeight: 64 },
  rowText: { flex: 1 },
  rowTitle: { ...type.body, color: colors.text },
  rowSubtitle: { ...type.small, color: colors.textMuted, marginTop: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stepValue: { ...type.heading, color: colors.text, minWidth: 62, textAlign: 'center' },
});
