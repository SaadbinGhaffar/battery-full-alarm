/** Full-screen backdrop: the flavor's dark gradient. Render it behind the content. */
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '../../theme';
import { useFlavor } from '../../hooks/useFlavor';

function JellyScene() {
  const [top, middle, bottom] = useFlavor().sky;
  return (
    <View
      pointerEvents="none"
      style={[styles.sky, { backgroundImage: `linear-gradient(165deg, ${top} 0%, ${middle} 60%, ${bottom} 100%)` }]}
    >
      <View style={styles.veil} />
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: colors.night },
  // Darkens the gradient so white text stays readable.
  veil: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(21, 7, 48, 0.45)' },
});

export default memo(JellyScene);
