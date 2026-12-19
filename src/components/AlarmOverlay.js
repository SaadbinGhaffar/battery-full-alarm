/**
 * Full-screen takeover while an alarm rings: a wildly wobbling tank with the
 * reading, what to do about it, and a big stop button. The Android back button
 * also stops it. (The anti-theft siren shows the PIN pad instead.)
 */
import React from 'react';
import { Animated, Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, type } from '../theme';
import { JellyButton } from './jelly/Jelly';
import JellyScene from './jelly/JellyScene';
import JellyTank from './jelly/JellyTank';
import { sway, useLoop, usePop } from './jelly/motion';

const VARIANTS = {
  charge: { jelly: 'lime', message: 'Unplug your phone now to keep the battery healthy.' },
  low: { jelly: 'berry', message: 'Plug your phone in before it runs out.' },
  heat: { jelly: 'mango', message: 'Unplug the charger and let your phone cool down.' },
};

function titleFor(kind, threshold) {
  if (kind === 'low') return 'Battery is low';
  if (kind === 'heat') return 'Battery is too hot';
  return threshold >= 100 ? 'Fully charged!' : 'Target reached!';
}

/** `temperature` is the formatted reading, shown instead of the % when too hot. */
export default function AlarmOverlay({ visible, percent, temperature, threshold, kind = 'charge', onDismiss }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const variant = VARIANTS[kind] ?? VARIANTS.charge;
  const hero = usePop({ active: visible });
  const footer = usePop({ active: visible, delay: 180 });
  const shake = useLoop(700, { running: visible });
  const readout = kind === 'heat' && temperature ? temperature : `${percent}%`;

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onDismiss}>
      <View style={styles.root}>
        <JellyScene jelly={variant.jelly} fast />
        <View style={[styles.content, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}>
          <Animated.View style={[styles.hero, hero]}>
            <Text style={styles.title} accessibilityRole="header">
              {titleFor(kind, threshold)}
            </Text>
            <Animated.View style={{ transform: [{ translateX: sway(shake, 5, { cycles: 2 }) }] }}>
              <JellyTank percent={percent} jelly={variant.jelly} size={Math.min(width * 0.82, height * 0.42)} charging={kind === 'charge'} lively>
                <Text style={styles.readout} accessibilityLabel={`Battery at ${readout}`} maxFontSizeMultiplier={1}>
                  {readout}
                </Text>
              </JellyTank>
            </Animated.View>
            <Text style={styles.message}>{variant.message}</Text>
          </Animated.View>
          <Animated.View style={footer}>
            <JellyButton label="Stop alarm" icon="check" jelly={variant.jelly} onPress={onDismiss} />
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  content: { flex: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  title: { ...type.display, color: colors.text, textAlign: 'center' },
  readout: { ...type.hero, color: colors.text, textShadowColor: 'rgba(30, 0, 60, 0.55)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 12 },
  message: { ...type.heading, color: colors.textDim, textAlign: 'center' },
});
