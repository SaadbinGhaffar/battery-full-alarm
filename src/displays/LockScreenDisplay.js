/**
 * What ChargingDisplayActivity shows over the lock screen: the chosen design and
 * nothing else. It's a root of its own, without the rest of the app behind it.
 *
 * It never offers plans here: without access it simply closes.
 */
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Battery from 'expo-battery';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { JellyButton } from '../components/jelly/Jelly';
import { useBatteryInfo } from '../hooks/useBatteryInfo';
import { useBatteryMonitor } from '../hooks/useBatteryMonitor';
import { describeEstimate, useChargeEstimate } from '../hooks/useChargeEstimate';
import { useFlavor } from '../hooks/useFlavor';
import { SettingsProvider, useSettings } from '../hooks/useSettings';
import { hasAccess, loadAccess } from '../premium/accessState';
import { getAlarmState, subscribeAlarm } from '../services/alarm';
import { dismissAlarm } from '../services/chargeAlert';
import { dismissLockDisplay, unlockFromDisplay } from '../services/nativeAlarm';
import { colors, fonts, spacing } from '../theme';
import { fontFiles } from '../theme/fontFiles';
import { describeBattery } from '../utils/battery';
import DisplayView from './DisplayView';

const SWIPE = 70; // dp upwards
const HINT_MS = 6000;

function Display() {
  const safe = useSafeAreaInsets();
  const flavor = useFlavor();
  const { settings } = useSettings();
  const { threshold } = settings;
  const { measured, track } = useChargeEstimate(threshold);
  const onReading = useCallback(
    ({ percent: p, state }) => track({ percent: p, charging: state === Battery.BatteryState.CHARGING }),
    [track]
  );
  const battery = useBatteryMonitor({ onReading });
  const info = useBatteryInfo();
  const alarm = useSyncExternalStore(subscribeAlarm, getAlarmState);
  const ringing = alarm.ringing && alarm.kind !== 'theft'; // only the PIN in the app stops the siren

  const [hint, setHint] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, []);

  const { percent, charging } = battery;
  const { targetReached, jelly, status } = describeBattery(battery, threshold, flavor.jelly);
  const estimate = charging && !targetReached ? describeEstimate({ measured, systemMinutes: info?.minutesToFull, threshold }) : null;

  const start = useRef(0);
  const onTouchStart = (e) => {
    start.current = e.nativeEvent.pageY;
  };
  const onTouchEnd = (e) => {
    if (start.current - e.nativeEvent.pageY > SWIPE) unlockFromDisplay();
  };

  return (
    <View style={styles.root} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <DisplayView
        design={settings.display}
        battery={{ percent, charging, jelly, status, estimate }}
        inset={ringing ? { top: 40, bottom: 104 } : undefined}
      />
      <View pointerEvents="box-none" style={[styles.footer, { bottom: safe.bottom + spacing.lg }]}>
        {ringing && <JellyButton label="Stop alarm" icon="check" jelly={jelly} onPress={dismissAlarm} />}
        {hint && !ringing && (
          <Text style={styles.hint} maxFontSizeMultiplier={1.2}>
            Swipe up to unlock
          </Text>
        )}
      </View>
    </View>
  );
}

/** Waits for the settings, and closes again if the trial or plan is over. */
function Gate() {
  const { hydrated } = useSettings();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    loadAccess().then(() => {
      if (hasAccess()) setAllowed(true);
      else dismissLockDisplay();
    });
  }, []);
  return hydrated && allowed ? <Display /> : null;
}

export default function LockScreenDisplay() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  return (
    <SafeAreaProvider style={styles.root}>
      {(fontsLoaded || !!fontError) && (
        <SettingsProvider>
          <Gate />
        </SettingsProvider>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  footer: { position: 'absolute', left: spacing.xl, right: spacing.xl },
  hint: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, color: colors.text, opacity: 0.8, textAlign: 'center' },
});
