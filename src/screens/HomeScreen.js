import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Platform, ScrollView, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Battery from 'expo-battery';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { colors, jellies, radius, spacing, states, type } from '../theme';
import { HEALTH_TIPS, THRESHOLD_OPTIONS, WARM_C } from '../constants';
import { useSettings } from '../hooks/useSettings';
import { useFlavor } from '../hooks/useFlavor';
import { useBatteryInfo } from '../hooks/useBatteryInfo';
import { useBatteryMonitor } from '../hooks/useBatteryMonitor';
import { describeEstimate, useChargeEstimate } from '../hooks/useChargeEstimate';
import { useAlarm } from '../providers/AlarmProvider';
import { usePremium } from '../premium/PremiumProvider';
import { ensureNotificationPermission, setupNotificationChannel } from '../services/notifications';
import { registerBackgroundTask } from '../services/backgroundTask';
import { startForegroundMonitor, stopForegroundMonitor } from '../services/foregroundService';
import {
  dismissAlarm,
  handleBatteryReading,
  handleTemperature,
  resetAlertSession,
  soundOptions,
} from '../services/chargeAlert';
import { hasPin } from '../services/antiTheft';
import { hasNativeAlarm } from '../services/nativeAlarm';
import { scheduleChargeReminder, cancelChargeReminder } from '../services/reminder';
import { maybeAskForReview } from '../services/reviewPrompt';
import { formatCountdown, formatTemp } from '../utils/format';

import Icon from '../components/jelly/Icon';
import { IconBlob, JellyButton, JellyCard, JellyPressable } from '../components/jelly/Jelly';
import JellyScene from '../components/jelly/JellyScene';
import JellyTank from '../components/jelly/JellyTank';
import { JellySegments } from '../components/jelly/controls';
import { usePop, useWobble } from '../components/jelly/motion';
import SettingsModal from '../components/SettingsModal';
import AlarmOverlay from '../components/AlarmOverlay';
import InsightsModal from '../components/InsightsModal';
import { PaywallModal } from '../components/Paywall';
import PinModal from '../components/PinModal';
import ChargingScreen from '../components/ChargingScreen';

const KEEP_AWAKE_TAG = 'charged-screen';
const LOW_BATTERY = 20;
const REVIEW_DELAY_MS = 2500;
const TIP_MS = 7000;
const PIN_CLOSED = { open: false, mode: 'enter', purpose: null };

function Header({ trial, onOpenPaywall }) {
  const pop = usePop();
  return (
    <Animated.View style={[styles.header, pop]}>
      <Text style={styles.logo} accessibilityRole="header">
        Charged
      </Text>
      {trial && (
        <JellyButton
          small
          jelly="grape"
          icon="clock"
          label={`${formatCountdown(trial.msLeft)} free`}
          onPress={onOpenPaywall}
          accessibilityLabel={`Free trial, ${formatCountdown(trial.msLeft)} left. See plans`}
        />
      )}
    </Animated.View>
  );
}

function Stat({ icon, jelly, label, value, delay }) {
  return (
    <JellyCard style={styles.stat} delay={delay}>
      <IconBlob icon={icon} jelly={jelly} size={34} />
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </JellyCard>
  );
}

/** One alarm on the home grid: solid jelly when on, clear when off. */
function AlarmTile({ icon, jelly, label, status, on, onPress, delay }) {
  const pop = usePop({ delay });
  const wobble = useWobble(on, 0.14);
  const ink = on ? jellies[jelly].ink : colors.text;
  return (
    <Animated.View style={[styles.tileWrap, pop]}>
      <Animated.View style={{ transform: wobble.transform }}>
        <JellyPressable
          jelly={on ? jelly : undefined}
          gloss={false}
          onPress={onPress}
          contentStyle={styles.tile}
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          accessibilityLabel={`${label} alarm, ${status}`}
        >
          {on && <View style={styles.tileShine} />}
          <Icon name={icon} size={30} color={on ? ink : colors.textMuted} />
          <View>
            <Text style={[styles.tileLabel, { color: ink }]}>{label}</Text>
            <Text style={[styles.tileStatus, { color: on ? ink : colors.textMuted }]}>{status}</Text>
          </View>
        </JellyPressable>
      </Animated.View>
    </Animated.View>
  );
}

function DockButton({ icon, label, onPress }) {
  return (
    <JellyPressable jelly={undefined} onPress={onPress} style={styles.dockItem} contentStyle={styles.dockButton} amount={0.14} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={icon} size={23} />
      <Text style={styles.dockLabel} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </JellyPressable>
  );
}

/** Battery-care tip that changes every few seconds. */
function TipCard() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * HEALTH_TIPS.length));
  const wobble = useWobble(index, 0.03);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % HEALTH_TIPS.length), TIP_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <Animated.View style={{ transform: wobble.transform }}>
      <JellyCard style={styles.tip} delay={560}>
        <IconBlob icon="heart" jelly="berry" size={40} />
        <Text style={styles.tipText}>{HEALTH_TIPS[index]}</Text>
      </JellyCard>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const flavor = useFlavor();
  const { settings, update } = useSettings();
  const { isAlarming, alarmPercent, alarmKind, start } = useAlarm();
  const { trial } = usePremium();

  const [sheet, setSheet] = useState(null); // 'settings' | 'insights' | 'display'
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [pinSet, setPinSet] = useState(false);
  const [pin, setPin] = useState(PIN_CLOSED);
  const closeSheet = useCallback(() => setSheet(null), []);

  useEffect(() => {
    hasPin().then(setPinSet);
  }, []);

  // ---- Battery readings ------------------------------------------------------
  const { measured, track } = useChargeEstimate(settings.threshold);
  const onReading = useCallback(
    ({ percent: p, state }) => {
      handleBatteryReading({ percent: p, state, settings });
      track({ percent: p, charging: state === Battery.BatteryState.CHARGING });
    },
    [settings, track]
  );
  const { percent, batteryState, pluggedIn, charging, full, notCharging, lowPowerMode, refresh } = useBatteryMonitor({ onReading });

  const onInfo = useCallback(
    (next) => handleTemperature({ percent, temperature: next.temperature, settings }),
    [percent, settings]
  );
  const info = useBatteryInfo({ onInfo });

  // A changed alarm level starts a fresh session, so it can ring again.
  const { enabled, threshold, fullAlarmEnabled, lowAlarmEnabled, lowAlarmThreshold, heatAlarmEnabled, heatAlarmTemp } = settings;
  const sessionKey = [enabled, threshold, fullAlarmEnabled, lowAlarmEnabled, lowAlarmThreshold, heatAlarmEnabled, heatAlarmTemp].join(':');
  const sessionKeyRef = useRef(sessionKey);
  useEffect(() => {
    if (sessionKeyRef.current !== sessionKey) resetAlertSession();
    sessionKeyRef.current = sessionKey;
    refresh();
  }, [sessionKey, refresh]);

  // ---- Background services ---------------------------------------------------
  useEffect(() => {
    (async () => {
      await ensureNotificationPermission();
      await setupNotificationChannel({ sound: settings.sound });
      await registerBackgroundTask();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wantMonitor = (enabled && settings.exactBackground) || settings.antiTheftEnabled;
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    if (wantMonitor) startForegroundMonitor();
    else stopForegroundMonitor();
  }, [wantMonitor]);

  useEffect(() => {
    if (settings.chargeReminderEnabled) scheduleChargeReminder(settings.chargeReminderHour);
    else cancelChargeReminder();
  }, [settings.chargeReminderEnabled, settings.chargeReminderHour]);

  useEffect(() => {
    if (!(pluggedIn && (settings.keepAwake || sheet === 'display'))) return undefined;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [settings.keepAwake, pluggedIn, sheet]);

  // Short buzz when the charger is connected / disconnected.
  const known = batteryState !== Battery.BatteryState.UNKNOWN;
  const prevPluggedRef = useRef(null);
  useEffect(() => {
    if (!known) return;
    const prev = prevPluggedRef.current;
    prevPluggedRef.current = pluggedIn;
    if (prev === null || prev === pluggedIn || !settings.plugAlert) return;
    Vibration.vibrate(pluggedIn ? [0, 130] : [0, 60, 90, 60]);
  }, [known, pluggedIn, settings.plugAlert]);

  // ---- Anti-theft PIN --------------------------------------------------------
  const onToggleAntiTheft = useCallback(
    (next) => {
      if (next && pinSet) update({ antiTheftEnabled: true });
      else if (next) setPin({ open: true, mode: 'set', purpose: 'enable' });
      else setPin({ open: true, mode: 'enter', purpose: 'disable' });
    },
    [pinSet, update]
  );
  // Changing the PIN asks for the current one first.
  const onChangePin = useCallback(() => setPin({ open: true, mode: 'enter', purpose: 'verify' }), []);

  const sirenActive = isAlarming && alarmKind === 'theft';
  const pinView = sirenActive ? { open: true, mode: 'enter', purpose: 'siren' } : pin;

  const onPinSuccess = () => {
    if (pinView.mode === 'set') setPinSet(true);
    if (pinView.purpose === 'verify') {
      setPin({ open: true, mode: 'set', purpose: 'change' });
      return;
    }
    if (pinView.purpose === 'enable') update({ antiTheftEnabled: true });
    if (pinView.purpose === 'disable') update({ antiTheftEnabled: false });
    if (pinView.purpose === 'siren') dismissAlarm();
    setPin(PIN_CLOSED);
  };

  // ---- Rating prompt, only while nothing else is on screen ---------------------
  const busy = isAlarming || !!sheet || paywallOpen || pin.open;
  useEffect(() => {
    if (busy) return undefined;
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(maybeAskForReview, REVIEW_DELAY_MS);
    };
    if (AppState.currentState === 'active') schedule();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') schedule();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [busy]);

  const onTest = () =>
    start({
      ...soundOptions(settings),
      sound: settings.sound,
      vibration: settings.vibration,
      percent: threshold, // preview the real thing
      title: '🔔 Test alarm',
      body: 'This is how Charged alerts you. Tap Stop alarm to silence it.',
    });

  // ---- Display ---------------------------------------------------------------
  const targetReached = percent != null && pluggedIn && (full || percent >= threshold);
  const low = !pluggedIn && percent != null && percent <= LOW_BATTERY;
  const tankJelly = targetReached ? states.good : low ? states.bad : flavor.jelly;

  const status = useMemo(() => {
    if (targetReached) return 'Target reached. Unplug me!';
    if (charging) return 'Charging';
    if (notCharging) return 'Plugged in, charging paused';
    if (low) return 'Running low';
    if (known) return 'On battery';
    return 'Checking…';
  }, [targetReached, charging, notCharging, known, low]);

  const estimate = charging && !targetReached
    ? describeEstimate({ measured, systemMinutes: info?.minutesToFull, threshold })
    : null;

  // Tapping a tile switches just that alarm; switching one on also turns the
  // master switch back on.
  const isOn = (key) => enabled && settings[key];
  const toggleAlarm = (key) => update(isOn(key) ? { [key]: false } : { enabled: true, [key]: true });

  // Paused below the target usually means the phone's own charge limit (often
  // 80%), in which case the target is never reached. Say so.
  const willRing = notCharging
    ? `I can’t ring at ${threshold}% if your phone stops at ${percent}%. Lower the target to match.`
    : `I’ll ring at ${threshold}%`;
  const hint = estimate
    ?? (isOn('fullAlarmEnabled') && !targetReached ? willRing : null)
    ?? (lowPowerMode ? 'Battery saver is on' : null);

  // A custom target set in Settings joins the quick picks.
  const targets = [...new Set([...THRESHOLD_OPTIONS, threshold])].sort((x, y) => x - y);

  const { fahrenheit } = settings;
  const temperature = info?.temperature;
  const watts = info?.currentMa && info.voltage ? (info.currentMa / 1000) * info.voltage : null;

  return (
    <View style={styles.root}>
      <JellyScene plain />

      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + DOCK_SPACE }]} showsVerticalScrollIndicator={false}>
          <Header trial={trial} onOpenPaywall={() => setPaywallOpen(true)} />

          <View
            style={styles.hero}
            accessible
            accessibilityLabel={percent == null ? 'Battery level unknown' : `Battery ${percent} percent. ${status}. ${hint ?? ''}`}
          >
            <JellyTank percent={percent ?? 0} jelly={tankJelly} size={Math.min(width * 0.74, height * 0.36)} charging={charging}>
              <Text style={styles.percent} maxFontSizeMultiplier={1}>
                {percent == null ? '--' : `${percent}%`}
              </Text>
            </JellyTank>
            <Text style={styles.status}>{status}</Text>
            {!!hint && <Text style={styles.hint}>{hint}</Text>}
          </View>

          {hasNativeAlarm && (
            <View style={styles.stats}>
              <Stat
                icon="thermo"
                jelly={temperature >= WARM_C ? states.bad : 'lime'}
                label={temperature >= WARM_C ? 'Warm' : 'Temperature'}
                value={formatTemp(temperature, fahrenheit)}
                delay={120}
              />
              <Stat icon="bolt" jelly="mango" label={pluggedIn ? 'Power in' : 'Power use'} value={watts == null ? '--' : `${watts.toFixed(1)} W`} delay={190} />
              <Stat icon="wave" jelly="blueberry" label="Voltage" value={info?.voltage ? `${info.voltage.toFixed(2)} V` : '--'} delay={260} />
            </View>
          )}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Charge to</Text>
            {!settings.sound && (
              <View style={styles.muted}>
                <Icon name="mute" size={17} color={colors.warm} />
                <Text style={styles.mutedText}>Alarm sound is off</Text>
              </View>
            )}
          </View>
          <JellySegments
            accessibilityLabel="Charge target"
            options={targets.map((v) => ({ key: v, label: `${v}%`, accessibilityLabel: `Charge to ${v} percent` }))}
            value={threshold}
            onChange={(v) => update({ threshold: v })}
          />

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Alarms</Text>
          </View>
          <View style={styles.grid}>
            <AlarmTile
              icon="bolt"
              jelly={flavor.jelly}
              label="Full charge"
              status={isOn('fullAlarmEnabled') ? `Rings at ${threshold}%` : 'Off'}
              on={isOn('fullAlarmEnabled')}
              onPress={() => toggleAlarm('fullAlarmEnabled')}
              delay={300}
            />
            <AlarmTile
              icon="battery"
              jelly="berry"
              label="Low battery"
              status={isOn('lowAlarmEnabled') ? `Rings at ${lowAlarmThreshold}%` : 'Off'}
              on={isOn('lowAlarmEnabled')}
              onPress={() => toggleAlarm('lowAlarmEnabled')}
              delay={370}
            />
            {hasNativeAlarm && (
              <AlarmTile
                icon="thermo"
                jelly="mango"
                label="Overheat"
                status={isOn('heatAlarmEnabled') ? `Rings at ${formatTemp(heatAlarmTemp, fahrenheit, 0)}` : 'Off'}
                on={isOn('heatAlarmEnabled')}
                onPress={() => toggleAlarm('heatAlarmEnabled')}
                delay={440}
              />
            )}
            <AlarmTile
              icon="shield"
              jelly="grape"
              label="Anti-theft"
              status={settings.antiTheftEnabled ? 'Armed' : 'Off'}
              on={settings.antiTheftEnabled}
              onPress={() => onToggleAntiTheft(!settings.antiTheftEnabled)}
              delay={510}
            />
          </View>

          <TipCard />
          <JellyButton label="Test the alarm" icon="play" onPress={onTest} style={styles.test} />
        </ScrollView>
      </SafeAreaView>

      <View style={[styles.dock, { bottom: insets.bottom + spacing.md }]}>
        <DockButton icon="chart" label="Insights" onPress={() => setSheet('insights')} />
        <DockButton icon="expand" label="Display" onPress={() => setSheet('display')} />
        <DockButton icon="sliders" label="Settings" onPress={() => setSheet('settings')} />
      </View>

      <SettingsModal
        visible={sheet === 'settings'}
        onClose={closeSheet}
        pinSet={pinSet}
        onOpenPaywall={() => setPaywallOpen(true)}
        onToggleAntiTheft={onToggleAntiTheft}
        onChangePin={onChangePin}
      />
      <InsightsModal visible={sheet === 'insights'} info={info} onClose={closeSheet} />
      <ChargingScreen
        visible={sheet === 'display'}
        percent={percent}
        jelly={tankJelly}
        charging={charging}
        statusText={status}
        estimate={estimate}
        onClose={closeSheet}
      />
      <PaywallModal visible={paywallOpen} onClose={() => setPaywallOpen(false)} />

      <PinModal
        key={`${pinView.purpose}-${pinView.mode}`}
        visible={pinView.open}
        mode={pinView.mode}
        dismissable={!sirenActive}
        title={sirenActive ? 'Enter your PIN to stop the siren' : pinView.purpose === 'verify' ? 'Enter your current PIN' : undefined}
        onClose={() => setPin(PIN_CLOSED)}
        onSuccess={onPinSuccess}
      />

      <AlarmOverlay
        visible={isAlarming && !sirenActive}
        percent={alarmPercent ?? percent ?? 100}
        temperature={temperature == null ? null : formatTemp(temperature, fahrenheit, 0)}
        threshold={threshold}
        kind={alarmKind}
        onDismiss={dismissAlarm}
      />
    </View>
  );
}

const DOCK_SPACE = 112;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.lg },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, paddingHorizontal: spacing.sm },
  logo: { ...type.display, color: colors.text },

  hero: { alignItems: 'center', paddingTop: spacing.md, paddingBottom: spacing.xl },
  percent: {
    ...type.hero,
    color: colors.text,
    textShadowColor: 'rgba(30, 0, 60, 0.55)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 12,
  },
  status: { ...type.title, color: colors.text, textAlign: 'center', marginTop: spacing.lg },
  hint: { ...type.body, color: colors.textDim, textAlign: 'center', marginTop: 2 },

  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.md },
  statValue: { ...type.heading, color: colors.text, marginTop: spacing.xs },
  statLabel: { ...type.label, color: colors.textMuted },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.sm, paddingHorizontal: spacing.sm },
  sectionTitle: { ...type.heading, color: colors.text },
  muted: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  mutedText: { ...type.small, color: colors.warm },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.md },
  tileWrap: { flexBasis: '45%', flexGrow: 1 },
  tile: { minHeight: 122, justifyContent: 'space-between', padding: spacing.lg, borderRadius: radius.lg },
  tileShine: {
    position: 'absolute',
    top: 5,
    left: 14,
    right: 14,
    height: 34,
    borderRadius: 20,
    backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 100%)',
  },
  tileLabel: { ...type.heading },
  tileStatus: { ...type.small, fontFamily: type.body.fontFamily },

  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 84 },
  tipText: { ...type.small, color: colors.textDim, flex: 1 },
  test: { marginTop: spacing.lg },

  dock: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs + 2,
    borderRadius: radius.xl,
    backgroundColor: '#321A68',
    boxShadow: 'inset 0px 2px 5px rgba(255, 255, 255, 0.35), inset 0px -5px 10px rgba(255, 255, 255, 0.07), 0px 10px 28px rgba(8, 0, 30, 0.6)',
  },
  dockItem: { flex: 1 },
  dockButton: { alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 58, borderRadius: radius.lg },
  dockLabel: { ...type.label, color: colors.textDim },
});
