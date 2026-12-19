import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';

import { colors, flavors, glassSurface, jellies, jellySurface, radius, spacing, type } from '../theme';
import { ALARM_VOLUME, CUSTOM_THRESHOLD, HEAT_ALARM, HOURS, LOCK_DISPLAY_MINUTES, LOW_ALARM, THRESHOLD_OPTIONS, TONES } from '../constants';
import { useFlavor } from '../hooks/useFlavor';
import { useLockDisplay } from '../hooks/useLockDisplay';
import { useSettings } from '../hooks/useSettings';
import { MANAGE_SUBSCRIPTION_URL, PRIVACY_URL, TERMS_URL } from '../premium/premiumConfig';
import { usePremium } from '../premium/PremiumProvider';
import {
  hasNativeAlarm,
  isUnrestricted,
  openBatterySettings,
  previewTone,
  stopTonePreview,
} from '../services/nativeAlarm';
import { formatCountdown, formatHour, formatTemp } from '../utils/format';
import { IconBlob, JellyButton, JellyPressable } from './jelly/Jelly';
import JellySheet, { SHEET_BOTTOM } from './jelly/JellySheet';
import { ButtonRow, JellySegments, Section, StepperRow, ToggleRow } from './jelly/controls';

const SUPPORT_EMAIL = 'saadghaffar97@gmail.com';

const TARGET_HINTS = {
  80: 'Best for battery lifespan',
  90: 'A balance of health and range',
  100: 'Maximum charge',
};

/** Trial countdown, access code or the active plan. */
function PlanCard({ onOpenPaywall }) {
  const { isPro, trial, codeMsLeft, plan } = usePremium();

  if (trial || codeMsLeft) {
    return (
      <View style={styles.plan}>
        <View style={styles.planRow}>
          <IconBlob icon="clock" jelly="grape" />
          <View style={styles.planText}>
            <Text style={styles.planTitle}>{codeMsLeft ? 'Access code' : 'Free trial'}</Text>
            <Text style={styles.planDetail}>{`${formatCountdown(codeMsLeft ?? trial.msLeft)} left`}</Text>
          </View>
          <JellyButton small label="See plans" onPress={onOpenPaywall} />
        </View>
      </View>
    );
  }
  if (!isPro) return null;

  const date = plan?.expiresAt ? new Date(plan.expiresAt).toLocaleDateString() : null;
  const detail = !plan ? 'Thank you!' : date ? `${plan.willRenew ? 'Renews' : 'Ends'} ${date}` : 'Lifetime. Thank you!';
  return (
    <View style={styles.plan}>
      <View style={styles.planRow}>
        <IconBlob icon="check" jelly="lime" />
        <View style={styles.planText}>
          <Text style={styles.planTitle}>Plan active</Text>
          <Text style={styles.planDetail}>{detail}</Text>
        </View>
        {!!date && <JellyButton small quiet label="Manage" onPress={() => Linking.openURL(MANAGE_SUBSCRIPTION_URL)} />}
      </View>
    </View>
  );
}

/** Tap a tone to pick it and hear it. */
function TonePicker({ value, onChange }) {
  const flavor = useFlavor();
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Alarm tone">
      {TONES.map((tone) => {
        const on = tone.key === value;
        return (
          <JellyPressable
            key={tone.key}
            jelly={on ? flavor.jelly : undefined}
            glow={false}
            streak={false}
            onPress={() => onChange(tone.key)}
            style={styles.toneWrap}
            contentStyle={styles.tone}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={tone.label}
          >
            <Text style={[styles.toneLabel, on && { color: jellies[flavor.jelly].ink }]} maxFontSizeMultiplier={1.15}>
              {tone.label}
            </Text>
          </JellyPressable>
        );
      })}
    </View>
  );
}

/** Four jelly drops; picking one recolors the whole app. */
function FlavorPicker({ value, onChange }) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Flavor">
      {Object.entries(flavors).map(([key, flavor]) => {
        const on = key === value;
        return (
          <JellyPressable
            key={key}
            onPress={() => onChange(key)}
            style={styles.flavorWrap}
            contentStyle={[styles.flavor, on && styles.flavorOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={flavor.label}
          >
            <View style={[styles.drop, jellySurface(flavor.jelly)]}>
              <View style={styles.dropShine} />
            </View>
            <Text style={[styles.flavorLabel, on && { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
              {flavor.label}
            </Text>
          </JellyPressable>
        );
      })}
    </View>
  );
}

/** Whether Android lets the background alarm run freely; re-read on return. */
function useUnrestricted(visible) {
  const [value, setValue] = useState(true);
  useEffect(() => {
    if (!visible) return undefined;
    const read = () => setValue(isUnrestricted());
    const first = setTimeout(read, 0);
    const sub = AppState.addEventListener('change', (next) => next === 'active' && read());
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, [visible]);
  return value;
}

export default function SettingsModal({ visible, onClose, pinSet, onOpenPaywall, onToggleAntiTheft, onChangePin }) {
  const { settings, update } = useSettings();
  const { restore, debug } = usePremium();
  const unrestricted = useUnrestricted(visible);
  const lock = useLockDisplay();
  const set = (key) => (value) => update({ [key]: value });
  const percent = (v) => `${v}%`;
  const isAndroid = Platform.OS === 'android';

  const close = useCallback(() => {
    stopTonePreview();
    onClose();
  }, [onClose]);

  const pickTone = (tone) => {
    update({ tone });
    previewTone(tone, settings.alarmVolume / 100);
  };

  const changeVolume = (alarmVolume) => {
    update({ alarmVolume });
    previewTone(settings.tone, alarmVolume / 100);
  };

  const onRestore = async () => {
    const result = await restore();
    if (result.error) Alert.alert('Couldn’t restore', 'Please check your connection and try again.');
    else if (result.customer.pro) Alert.alert('Plan restored', 'Your plan is active on this phone.');
    else Alert.alert('Nothing to restore', 'There’s no active plan on this Google Play account.');
  };

  return (
    <JellySheet visible={visible} title="Settings" onClose={close}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <PlanCard onOpenPaywall={onOpenPaywall} />

        <Section title="Charge target">
          <View style={styles.target}>
            <JellySegments
              accessibilityLabel="Charge target"
              options={THRESHOLD_OPTIONS.map((v) => ({ key: v, label: percent(v), accessibilityLabel: `Alert at ${v} percent` }))}
              value={settings.threshold}
              onChange={set('threshold')}
            />
            <Text style={styles.hint}>{TARGET_HINTS[settings.threshold] ?? 'Your own target'}</Text>
          </View>
          <StepperRow title="Fine tune" {...CUSTOM_THRESHOLD} value={settings.threshold} format={percent} onChange={set('threshold')} />
        </Section>

        <Section title="Alarms">
          <ToggleRow title="Monitoring" subtitle="Master switch for the three alarms below" value={settings.enabled} onChange={set('enabled')} />
          <ToggleRow title="Full charge" subtitle="Ring when the target is reached" value={settings.fullAlarmEnabled} onChange={set('fullAlarmEnabled')} />
          <ToggleRow title="Low battery" subtitle="Ring before your phone dies" value={settings.lowAlarmEnabled} onChange={set('lowAlarmEnabled')} />
          {settings.lowAlarmEnabled && (
            <StepperRow
              title="Ring at"
              min={LOW_ALARM.min}
              max={LOW_ALARM.max}
              step={LOW_ALARM.step}
              value={settings.lowAlarmThreshold}
              format={percent}
              onChange={set('lowAlarmThreshold')}
            />
          )}
          {hasNativeAlarm && (
            <ToggleRow title="Overheat" subtitle="Ring when the battery gets too hot" value={settings.heatAlarmEnabled} onChange={set('heatAlarmEnabled')} />
          )}
          {hasNativeAlarm && settings.heatAlarmEnabled && (
            <StepperRow
              title="Ring above"
              min={HEAT_ALARM.min}
              max={HEAT_ALARM.max}
              step={HEAT_ALARM.step}
              value={settings.heatAlarmTemp}
              format={(v) => formatTemp(v, settings.fahrenheit, 0)}
              onChange={set('heatAlarmTemp')}
            />
          )}
          <ToggleRow
            title="Anti-theft"
            subtitle="Siren if the charger is pulled. Only your PIN stops it."
            value={settings.antiTheftEnabled}
            onChange={onToggleAntiTheft}
          />
          {pinSet && <ButtonRow title="PIN" subtitle="4 digits, stored on this phone" label="Change" onPress={onChangePin} />}
        </Section>

        <Section title="Sound">
          <ToggleRow title="Alarm sound" subtitle="Plays at your alarm volume, even in silent mode" value={settings.sound} onChange={set('sound')} />
          {hasNativeAlarm && settings.sound && <TonePicker value={settings.tone} onChange={pickTone} />}
          {settings.sound && (
            <StepperRow title="Volume" {...ALARM_VOLUME} value={settings.alarmVolume} format={percent} onChange={changeVolume} />
          )}
          {hasNativeAlarm && settings.sound && (
            <ToggleRow title="Gentle start" subtitle="Fade in over 20 seconds" value={settings.fadeIn} onChange={set('fadeIn')} />
          )}
          <ToggleRow title="Vibration" subtitle="Buzz while an alarm rings" value={settings.vibration} onChange={set('vibration')} />
        </Section>

        <Section title="Quiet hours">
          <ToggleRow
            title="Mute at night"
            subtitle="No alarm sound in these hours. The anti-theft siren still sounds."
            value={settings.quietHoursEnabled}
            onChange={set('quietHoursEnabled')}
          />
          {settings.quietHoursEnabled && (
            <StepperRow title="From" {...HOURS} wrap value={settings.quietStart} format={formatHour} onChange={set('quietStart')} />
          )}
          {settings.quietHoursEnabled && (
            <StepperRow title="Until" {...HOURS} wrap value={settings.quietEnd} format={formatHour} onChange={set('quietEnd')} />
          )}
        </Section>

        <Section title="Notifications">
          <ToggleRow title="Alarm notification" subtitle="Show a system alert with the alarm" value={settings.notification} onChange={set('notification')} />
          <ToggleRow title="Plug buzz" subtitle="Short buzz when the charger connects" value={settings.plugAlert} onChange={set('plugAlert')} />
          <ToggleRow title="Daily reminder" subtitle="A nudge to charge your phone" value={settings.chargeReminderEnabled} onChange={set('chargeReminderEnabled')} />
          {settings.chargeReminderEnabled && (
            <StepperRow title="Remind at" {...HOURS} wrap value={settings.chargeReminderHour} format={formatHour} onChange={set('chargeReminderHour')} />
          )}
        </Section>

        <Section title="Reliability">
          {isAndroid && (
            <ToggleRow
              title="Background alarm"
              subtitle="Rings on time with the app closed. Shows a small ongoing notification."
              value={settings.exactBackground}
              onChange={set('exactBackground')}
            />
          )}
          {hasNativeAlarm && (
            <ButtonRow
              title={unrestricted ? 'Battery access: OK' : 'Battery access: limited'}
              subtitle={
                unrestricted
                  ? 'Android won’t pause your alarms'
                  : 'Android may pause your alarms. Find Charged in the list and choose "Don’t optimize".'
              }
              label={unrestricted ? 'View' : 'Fix'}
              onPress={openBatterySettings}
            />
          )}
          <ToggleRow title="Keep screen on" subtitle="Stay awake while plugged in" value={settings.keepAwake} onChange={set('keepAwake')} />
        </Section>

        {lock.available && (
          <Section title="Lock screen display">
            <ToggleRow
              title="Show while charging"
              subtitle="Your charging display opens over the lock screen. Choose a design under Display."
              value={lock.on}
              onChange={lock.toggle}
            />
            {lock.on && (
              <View style={styles.target}>
                <JellySegments
                  accessibilityLabel="How long the lock screen display stays on"
                  options={LOCK_DISPLAY_MINUTES}
                  value={settings.lockDisplayMinutes}
                  onChange={set('lockDisplayMinutes')}
                />
                <Text style={styles.hint}>
                  {settings.lockDisplayMinutes ? 'Then the screen turns off as usual' : 'Stays on until you unplug. Uses a little power.'}
                </Text>
              </View>
            )}
            {lock.on && (
              <ToggleRow title="Dim the screen" subtitle="After 15 seconds. Touch it to brighten." value={settings.lockDisplayDim} onChange={set('lockDisplayDim')} />
            )}
          </Section>
        )}

        <Section title="Flavor">
          <FlavorPicker value={settings.scene} onChange={set('scene')} />
          <ToggleRow title="Fahrenheit" subtitle="Show temperatures in °F" value={settings.fahrenheit} onChange={set('fahrenheit')} />
        </Section>

        <Section title="About">
          <ButtonRow title="Restore purchase" subtitle="Already paid? Bring your plan back" label="Restore" onPress={onRestore} />
          <ButtonRow
            title="Support"
            subtitle={SUPPORT_EMAIL}
            label="Email"
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Charged%20support`).catch(() => {})}
          />
          <ButtonRow title="Privacy policy" label="Open" onPress={() => Linking.openURL(PRIVACY_URL)} />
          <ButtonRow title="Terms of use" label="Open" onPress={() => Linking.openURL(TERMS_URL)} />
        </Section>

        {debug && (
          <Section title="Developer">
            <ButtonRow title="End trial now" subtitle="Development builds only" label="End" onPress={() => debug.setTrial(false)} />
            <ButtonRow title="Restart trial" label="Start" onPress={() => debug.setTrial(true)} />
            <ButtonRow title="Pretend to pay" label="Unlock" onPress={() => debug.setPro(true)} />
          </Section>
        )}

        <Text style={styles.footnote}>{`Charged ${Constants.expoConfig?.version ?? ''}`}</Text>
      </ScrollView>
    </JellySheet>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: SHEET_BOTTOM },

  plan: { ...glassSurface, borderRadius: radius.lg, padding: spacing.lg, marginTop: spacing.sm },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  planText: { flex: 1 },
  planTitle: { ...type.heading, color: colors.text },
  planDetail: { ...type.small, color: colors.textDim },

  target: { paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  hint: { ...type.small, color: colors.textDim, textAlign: 'center' },

  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.lg },
  toneWrap: { flexGrow: 1, flexBasis: '30%' },
  tone: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  toneLabel: { ...type.body, color: colors.textDim },

  flavorWrap: { flex: 1 },
  flavor: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.xs, borderRadius: radius.md },
  flavorOn: { backgroundColor: 'rgba(255, 255, 255, 0.24)' },
  flavorLabel: { ...type.label, color: colors.textMuted },
  drop: { width: 46, height: 46, borderRadius: 23 },
  dropShine: { position: 'absolute', top: 6, left: 11, width: 20, height: 10, borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.6)' },

  footnote: { ...type.small, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
