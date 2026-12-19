/**
 * Scheduled local notifications: the daily "charge your phone" reminder and the
 * free-trial notices. Never throws.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { REMINDER_CHANNEL_ID } from '../constants';

const DAILY_ID = 'charge-reminder-daily';
const TRIAL_LAST_DAY_ID = 'trial-last-day';
const TRIAL_ENDED_ID = 'trial-ended';
const DAY_MS = 24 * 60 * 60 * 1000;

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Reminders',
    description: 'Daily charge reminder and free-trial notices',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function cancel(identifier) {
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // nothing scheduled
  }
}

async function schedule(identifier, content, trigger) {
  try {
    await cancel(identifier);
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier,
      content,
      trigger: { ...trigger, channelId: REMINDER_CHANNEL_ID },
    });
    return true;
  } catch {
    return false;
  }
}

/** Schedule (or reschedule) the daily reminder at `hour` (0–23). */
export function scheduleChargeReminder(hour = 20) {
  return schedule(
    DAILY_ID,
    { title: '🔋 Charge reminder', body: 'Time to top up your battery.' },
    { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 }
  );
}

export function cancelChargeReminder() {
  return cancel(DAILY_ID);
}

/** One notice a day before the trial ends and one when it ends. */
export async function scheduleTrialNotices(endsAt) {
  const { DATE } = Notifications.SchedulableTriggerInputTypes;
  const notices = [
    [
      TRIAL_LAST_DAY_ID,
      endsAt - DAY_MS,
      '⏳ 1 day left in your free trial',
      'Pick a plan to keep your battery alarms running.',
    ],
    [
      TRIAL_ENDED_ID,
      endsAt,
      '⚡ Your free trial has ended',
      'Charged has stopped watching your battery. Open the app to pick a plan.',
    ],
  ];
  for (const [id, date, title, body] of notices) {
    if (date > Date.now()) await schedule(id, { title, body }, { type: DATE, date });
  }
}

export async function cancelTrialNotices() {
  await cancel(TRIAL_LAST_DAY_ID);
  await cancel(TRIAL_ENDED_ID);
}
