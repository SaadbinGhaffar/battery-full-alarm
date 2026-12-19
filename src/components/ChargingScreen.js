/**
 * Full-screen charging display: just the tank, big and beautiful, for a phone on
 * its charger. The screen stays on while it's open and the phone is charging.
 */
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, type } from '../theme';
import JellyScene from './jelly/JellyScene';
import JellyTank from './jelly/JellyTank';

export default function ChargingScreen({ visible, percent, jelly, charging, statusText, estimate, onClose }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <JellyScene />
        <Pressable
          style={[styles.content, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={`Battery ${percent ?? 'unknown'} percent, ${statusText}. Tap to close`}
        >
          <View style={styles.middle}>
            <JellyTank percent={percent ?? 0} jelly={jelly} size={Math.min(width * 0.78, height * 0.44)} charging={charging} gentle>
              <Text style={styles.percent} maxFontSizeMultiplier={1}>
                {percent == null ? '--' : `${percent}%`}
              </Text>
            </JellyTank>
            <Text style={styles.status}>{statusText}</Text>
            {!!estimate && <Text style={styles.estimate}>{estimate}</Text>}
          </View>
          <Text style={styles.exit}>Tap outside the jelly to close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  content: { flex: 1, paddingHorizontal: spacing.lg, alignItems: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  percent: {
    ...type.hero,
    fontSize: 88,
    lineHeight: 98,
    color: colors.text,
    textShadowColor: 'rgba(30, 0, 60, 0.55)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 14,
  },
  status: { ...type.title, color: colors.text, marginTop: spacing.lg },
  estimate: { ...type.heading, color: colors.textDim },
  exit: { ...type.small, color: colors.textMuted },
});
