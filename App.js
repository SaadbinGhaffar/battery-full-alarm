import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';

import { SettingsProvider, useSettings } from './src/hooks/useSettings';
import { AlarmProvider, useAlarm } from './src/providers/AlarmProvider';
import { PremiumProvider, usePremium } from './src/premium/PremiumProvider';
import { stopForegroundMonitor } from './src/services/foregroundService';
import { configureLockDisplay } from './src/services/nativeAlarm';
import { cancelChargeReminder } from './src/services/reminder';
import { fontFiles } from './src/theme/fontFiles';
import HomeScreen from './src/screens/HomeScreen';
import Onboarding from './src/components/Onboarding';
import Paywall from './src/components/Paywall';

// Keep the splash up until fonts, settings and access are known (no flash).
SplashScreen.preventAutoHideAsync().catch(() => {});

/** Picks the screen: intro first, then the app, or the paywall without access. */
function Root() {
  const { ready, hasAccess } = usePremium();
  const { settings, update, hydrated } = useSettings();
  const { isAlarming } = useAlarm();
  const loaded = ready && hydrated;
  const locked = loaded && !hasAccess;

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // Without access nothing may keep running in the background.
  useEffect(() => {
    if (!locked) return;
    stopForegroundMonitor();
    cancelChargeReminder();
    configureLockDisplay({ enabled: false });
  }, [locked]);

  if (!loaded) return null;
  // A ringing alarm must always be stoppable, even if the trial ends meanwhile.
  if (locked && !isAlarming) return <Paywall />;
  if (!settings.onboarded) return <Onboarding onDone={() => update({ onboarded: true })} />;
  return <HomeScreen />;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <PremiumProvider>
        <SettingsProvider>
          <AlarmProvider>
            <Root />
          </AlarmProvider>
        </SettingsProvider>
      </PremiumProvider>
    </SafeAreaProvider>
  );
}
