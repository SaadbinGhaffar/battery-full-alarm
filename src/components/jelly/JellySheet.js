import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { colors, radius, spacing, type } from '../../theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { JellyIconButton } from './Jelly';

/**
 * Bottom sheet that bounces up like it's made of jelly. Content runs to the
 * screen edge, so scrolling children need `SHEET_BOTTOM` padding at the end.
 */
export default function JellySheet({ visible, title, onClose, onShow, children }) {
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [value] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    value.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) Animated.spring(value, { toValue: 1, friction: 7.5, tension: 120, useNativeDriver: true }).start();
  }, [visible, reduceMotion, value]);

  const transform = useMemo(
    () => [
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [height * 0.7, 0] }) },
      { scaleX: value.interpolate({ inputRange: [0, 1, 1.2], outputRange: [0.9, 1, 0.97] }) },
    ],
    [value, height]
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onShow={onShow} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={`Close ${title}`} />
        <Animated.View style={[styles.sheet, { height: height * 0.9, transform }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <JellyIconButton icon="close" onPress={onClose} accessibilityLabel={`Close ${title}`} />
          </View>
          <View style={styles.content}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

// Extra sheet below the screen edge, so the bounce never shows a gap.
const OVERHANG = 60;

/** Clears the navigation bar at the end of a scrolling sheet. */
export const SHEET_BOTTOM = 72;

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10, 0, 30, 0.6)' },
  sheet: {
    marginBottom: -OVERHANG,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.sheet,
    backgroundImage: 'linear-gradient(180deg, #34196B 0%, #22104A 35%)',
    borderTopWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    overflow: 'hidden',
  },
  handle: { alignSelf: 'center', width: 48, height: 5, borderRadius: 3, marginTop: spacing.md, backgroundColor: colors.cardEdge },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  title: { ...type.title, color: colors.text },
  content: { flex: 1, marginBottom: OVERHANG },
});
