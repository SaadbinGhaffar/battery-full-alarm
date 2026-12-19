/**
 * The single place that decides when to ring.
 *
 * Three readers feed battery readings in — the open app (live listener), the
 * Android foreground service (polls + listener) and the periodic background
 * task — and all of them call `handleBatteryReading`. Each alarm fires once per
 * session no matter which reader sees it first, thanks to a latch:
 *
 *  - an in-memory flag dedupes readers in the same JS runtime instantly;
 *  - a stored flag dedupes across app restarts / headless runs.
 *
 * Alarms: charge target, low battery, overheating, and the anti-theft siren.
 * Every reading also goes into the history log. Nothing runs without access
 * (an active plan or free trial, see premium/accessState).
 */
import * as Battery from 'expo-battery';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { HEAT_ALARM } from '../constants';
import { hasAccess } from '../premium/accessState';
import { formatTemp } from '../utils/format';
import { startAlarm, stopAlarm, isAlarmRinging, getAlarmState } from './alarm';
import { recordReading } from './history';
import { hasNativeAlarm, readBatteryInfo } from './nativeAlarm';
import {
  STOP_ALARM_ACTION,
  chargeMessage,
  dismissAlertNotification,
  presentAlertNotification,
  setupNotificationChannel,
} from './notifications';
import { noteChargeSuccess } from './reviewPrompt';

// Hysteresis so a value hovering at its threshold doesn't re-trigger.
const CHARGE_REARM_MARGIN = 3; // %
const LOW_REARM_MARGIN = 5; // %
const HEAT_REARM_MARGIN = 2; // °C

/** Fires once until re-armed, across readers and app restarts. */
function createLatch(key) {
  let fired = false; // in this JS runtime
  let storageClear = false; // stored flag known to be clear: skip redundant writes
  return {
    /** Claim the latch. Resolves true for the one caller that may ring. */
    async claim() {
      if (fired) return false;
      fired = true; // set synchronously: concurrent readers bail out above
      storageClear = false;
      try {
        if ((await AsyncStorage.getItem(key)) === 'done') return false;
        await AsyncStorage.setItem(key, 'done');
      } catch {
        // storage unavailable: the in-memory flag still prevents repeats
      }
      return true;
    },
    rearm() {
      fired = false;
      if (storageClear) return;
      storageClear = true;
      AsyncStorage.removeItem(key).catch(() => {});
    },
  };
}

const chargeLatch = createLatch('@charged/last-bg-alert');
const lowLatch = createLatch('@charged/low-alerted');
const heatLatch = createLatch('@charged/heat-alerted');

let wasPlugged = null; // last plug state, for the anti-theft unplug edge

export function isPlugged(state) {
  return (
    state === Battery.BatteryState.CHARGING ||
    state === Battery.BatteryState.FULL ||
    state === Battery.BatteryState.NOT_CHARGING
  );
}

export function isTargetReached(percent, state, threshold) {
  return state === Battery.BatteryState.FULL || percent >= threshold;
}

/** True when the current time falls inside the user's quiet-hours window. */
export function inQuietHours(settings, now = new Date()) {
  if (!settings?.quietHoursEnabled) return false;
  const h = now.getHours();
  const s = settings.quietStart ?? 22;
  const e = settings.quietEnd ?? 7;
  if (s === e) return false;
  return s < e ? h >= s && h < e : h >= s || h < e; // handle overnight wrap
}

/** The user's tone, volume and fade, for `startAlarm`. */
export function soundOptions(settings) {
  return {
    tone: settings.tone,
    volume: (settings.alarmVolume ?? 100) / 100,
    fadeIn: settings.fadeIn,
  };
}

/**
 * Ring following the user's settings. On Android the native alarm posts its own
 * notification (its STOP button works on the lock screen); elsewhere we post one.
 */
async function ring({ kind, percent, settings, title, body }) {
  const sound = settings.sound && !inQuietHours(settings);
  startAlarm({
    ...soundOptions(settings),
    sound,
    vibration: settings.vibration,
    percent,
    notify: settings.notification,
    kind,
    title,
    body,
  });
  if (settings.notification && !hasNativeAlarm) {
    await setupNotificationChannel({ sound: settings.sound });
    await presentAlertNotification({ title, body, sound });
  }
}

async function fireChargeAlert({ percent, settings }) {
  if (!(await chargeLatch.claim())) return false;
  noteChargeSuccess();
  const message = chargeMessage({ percent, threshold: settings.threshold });
  await ring({ kind: 'charge', percent, settings, ...message });
  return true;
}

async function fireLowAlert({ percent, settings }) {
  if (!(await lowLatch.claim())) return false;
  await ring({
    kind: 'low',
    percent,
    settings,
    title: '🪫 Low battery',
    body: `Battery is at ${percent}%. Plug in soon.`,
  });
  return true;
}

async function fireHeatAlert({ percent, temperature, settings }) {
  if (!(await heatLatch.claim())) return false;
  const reading = formatTemp(temperature, settings.fahrenheit);
  await ring({
    kind: 'heat',
    percent,
    settings,
    title: '🔥 Battery is too hot',
    body: `It's at ${reading}. Unplug the charger and let the phone cool down.`,
  });
  return true;
}

/**
 * Anti-theft siren: fires when the charger is pulled while armed. Always sounds
 * at full alarm volume (that's the point), and only the PIN stops it.
 */
function fireTheftAlert({ percent }) {
  startAlarm({
    sound: true,
    vibration: true,
    percent,
    notify: true,
    kind: 'theft',
    tone: 'siren',
    maxVolume: true,
    title: '🚨 Anti-theft alarm',
    body: 'The charger was unplugged. Enter your PIN in the app to stop the siren.',
  });
  return true;
}

/** Silence the alarm and clear its notification. The session stays alerted. */
export function dismissAlarm() {
  stopAlarm();
  dismissAlertNotification();
}

/** Re-arm immediately, e.g. after the user picks a new target. */
export function resetAlertSession() {
  chargeLatch.rearm();
  lowLatch.rearm();
  heatLatch.rearm();
}

function ringingKind() {
  return isAlarmRinging() ? getAlarmState().kind : null;
}

/** Overheat check. Also called by the open app between battery readings. */
export async function handleTemperature({ percent, temperature, settings }) {
  if (temperature == null || !hasAccess()) return false;
  const limit = settings.heatAlarmTemp ?? HEAT_ALARM.default;
  if (temperature <= limit - HEAT_REARM_MARGIN) heatLatch.rearm();
  if (!settings.enabled || !settings.heatAlarmEnabled || temperature < limit) return false;
  if (ringingKind()) return false; // don't talk over another alarm; the next reading retries
  return fireHeatAlert({ percent, temperature, settings });
}

/**
 * Feed one battery reading in. `settings` are the current user settings.
 * Safe to call as often as readings arrive.
 */
export async function handleBatteryReading({ percent, state, settings }) {
  if (percent == null || state === Battery.BatteryState.UNKNOWN) return false;

  const plugged = isPlugged(state);
  const prevPlugged = wasPlugged;
  wasPlugged = plugged;

  // While the anti-theft siren rings only the PIN stops it: ignore everything
  // else so nothing silences or replaces the siren.
  if (ringingKind() === 'theft') return false;

  // Unplugging answers a charge alarm, plugging in answers a low-battery one.
  if (ringingKind() === (plugged ? 'low' : 'charge')) dismissAlarm();

  if (!hasAccess()) return false;

  const temperature = readBatteryInfo()?.temperature ?? null;
  const reachedTarget = plugged && isTargetReached(percent, state, settings.threshold);
  recordReading({ percent, plugged, reachedTarget, temperature });

  if (settings.antiTheftEnabled && prevPlugged === true && !plugged) {
    return fireTheftAlert({ percent });
  }

  if (await handleTemperature({ percent, temperature, settings })) return true;

  if (!plugged) {
    chargeLatch.rearm();
    if (percent > settings.lowAlarmThreshold + LOW_REARM_MARGIN) lowLatch.rearm();
    if (settings.enabled && settings.lowAlarmEnabled && percent <= settings.lowAlarmThreshold) {
      return fireLowAlert({ percent, settings });
    }
    return false;
  }

  lowLatch.rearm();
  if (settings.enabled && settings.fullAlarmEnabled && reachedTarget) return fireChargeAlert({ percent, settings });
  if (percent < settings.threshold - CHARGE_REARM_MARGIN) chargeLatch.rearm();
  return false;
}

// "Stop alarm" on the notification (where there's no native alarm). Delivered
// while the app runs in the background too.
try {
  Notifications.addNotificationResponseReceivedListener((response) => {
    // The anti-theft siren needs the PIN inside the app.
    if (response.actionIdentifier === STOP_ALARM_ACTION && getAlarmState().kind !== 'theft') {
      dismissAlarm();
    }
  });
} catch {
  // notifications unavailable (e.g. web)
}
