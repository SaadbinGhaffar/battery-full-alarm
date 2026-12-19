/** Shows a design full-size, by key, with the time and the battery filled in. */
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DISPLAYS } from './designs';
import { useClock } from './useClock';

// The whole picture wanders a few dp a minute, so an OLED screen doesn't wear
// unevenly. The design is drawn slightly larger than the screen to cover that.
const DRIFT = 6;

/**
 * `battery`: { percent, charging, jelly, status, estimate }. `inset` keeps text
 * clear of controls: { top, bottom }, added to the safe area.
 */
export default function DisplayView({ design, battery, active = true, inset }) {
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const clock = useClock();
  const { Component } = DISPLAYS.find((d) => d.key === design) ?? DISPLAYS[0];

  const step = Number(clock.minute);
  const x = Math.round(DRIFT * Math.sin(step * 0.9));
  const y = Math.round(DRIFT * Math.cos(step * 1.3));
  const size = { width: width + DRIFT * 2, height: height + DRIFT * 2 };
  return (
    <View style={styles.window}>
      <View style={[styles.stage, size, { transform: [{ translateX: x }, { translateY: y }] }]}>
        <Component
          {...size}
          top={safe.top + (inset?.top ?? 40)}
          bottom={safe.bottom + (inset?.bottom ?? 64)}
          active={active}
          clock={clock}
          {...battery}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { flex: 1, overflow: 'hidden', backgroundColor: '#000000' },
  stage: { position: 'absolute', left: -DRIFT, top: -DRIFT },
});
