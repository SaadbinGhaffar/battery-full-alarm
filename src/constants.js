/** App-wide constants: storage keys, task + channel identifiers, defaults. */

export const STORAGE_KEY = '@charged/settings/v2';

export const BACKGROUND_TASK_NAME = 'charged-battery-full-check';

export const NOTIFICATION_CHANNEL_ID = 'battery-full';

/** Silent channel used while the native alarm does the ringing (Android). */
export const SILENT_CHANNEL_ID = 'charge-alert';

/** Channel for the daily reminder and free-trial notices. */
export const REMINDER_CHANNEL_ID = 'reminders';

/** Bump when a stored-settings migration is needed (see settingsStore). */
export const SETTINGS_SCHEMA = 4;

/** AsyncStorage key for the anti-theft PIN (hashed, see services/antiTheft). */
export const PIN_KEY = '@charged/antitheft/pin';

/** Bundled alarm file name (declared in app.json -> expo-notifications sounds). */
export const ALARM_SOUND_FILE = 'alarm.wav';

/** Quick-pick charge targets. 100% = full; 80/90% preserve health. */
export const THRESHOLD_OPTIONS = [80, 90, 100];

/** Custom charge target bounds + step. */
export const CUSTOM_THRESHOLD = { min: 50, max: 100, step: 5 };

/** Low-battery alarm bounds + step + default. */
export const LOW_ALARM = { min: 5, max: 40, step: 5, default: 15 };

/** Overheat alarm bounds (°C) + step + default. */
export const HEAT_ALARM = { min: 38, max: 50, step: 1, default: 43 };

/** From here (°C) the battery is shown as warm: heat speeds up aging. */
export const WARM_C = 39;

/** Alarm tones bundled in modules/charged-alarm (keys match AlarmPlayer.kt). */
export const TONES = [
  { key: 'classic', label: 'Classic' },
  { key: 'arcade', label: 'Arcade' },
  { key: 'digital', label: 'Digital' },
  { key: 'radar', label: 'Radar' },
  { key: 'chime', label: 'Chime' },
  { key: 'siren', label: 'Siren' },
];

/** Alarm volume bounds + step, % of the phone's alarm volume. */
export const ALARM_VOLUME = { min: 10, max: 100, step: 10 };

/** Bounds + step for the battery's factory capacity (mAh), entered by the user. */
export const DESIGN_CAPACITY = { min: 1500, max: 12000, step: 50 };

/** Anti-theft PIN length. */
export const PIN_LENGTH = 4;

/** Hour-of-day bounds (24h clock) for quiet hours and the daily reminder. */
export const HOURS = { min: 0, max: 23 };

/** Battery care tips shown on the home screen. */
export const HEALTH_TIPS = [
  'Keep your charge between 20% and 80% to extend battery lifespan.',
  'Avoid charging to 100% every time — set an 80% or 90% target.',
  'Heat is the enemy. Don’t charge under a pillow or in direct sun.',
  'Unplug once charged — long trickle charging ages the battery.',
  'Use the original or a certified charger for safe, steady power.',
  'Let the battery breathe — avoid draining to 0% often.',
];

/** How long the lock-screen display stays on, minutes (0 = until unplugged). */
export const LOCK_DISPLAY_MINUTES = [
  { key: 5, label: '5 min' },
  { key: 30, label: '30 min' },
  { key: 0, label: 'Always' },
];

/** Default user settings, merged with whatever is persisted. */
export const DEFAULT_SETTINGS = {
  enabled: true, // master switch for all battery alarms
  fullAlarmEnabled: true, // ring when the charge target is reached
  threshold: 100, // notify when charge reaches this %
  sound: true, // play the looping alarm tone
  vibration: true, // vibrate while the alarm is active
  notification: true, // post a system notification
  keepAwake: false, // keep the screen on while charging (in-app)
  exactBackground: true, // Android: foreground-service monitor, rings with the app closed
  plugAlert: false, // short buzz when the charger is connected / disconnected

  // Quiet hours: during this window alarms make no sound (except anti-theft).
  quietHoursEnabled: false,
  quietStart: 22, // hour (inclusive)
  quietEnd: 7, // hour (exclusive)

  // Daily "charge your phone" reminder notification.
  chargeReminderEnabled: false,
  chargeReminderHour: 20,

  // How the alarm sounds (Android).
  tone: 'classic',
  alarmVolume: 100, // % of the phone's alarm volume
  fadeIn: false, // start quietly, reach full volume in 20 s

  lowAlarmEnabled: false, // ring when the battery drains to lowAlarmThreshold
  lowAlarmThreshold: LOW_ALARM.default, // %
  heatAlarmEnabled: false, // ring when the battery gets hotter than heatAlarmTemp
  heatAlarmTemp: HEAT_ALARM.default, // °C
  antiTheftEnabled: false, // armed: siren on the plugged→unplugged edge, PIN to stop

  fahrenheit: false, // temperature unit shown in the app
  designCapacity: null, // factory battery capacity in mAh, for the health estimate
  display: 'jelly', // charging display design, see displays/designs.js
  lockDisplay: false, // Android: show it over the lock screen while charging
  lockDisplayMinutes: 0, // close it again after this long, 0 = stay until unplugged
  lockDisplayDim: true, // lower the brightness after a few seconds

  scene: 'sunset', // color flavor, see `flavors` in theme/index.js
  onboarded: false, // has seen the intro

  schema: SETTINGS_SCHEMA,
};

/** Foreground-service (exact background) polling interval, milliseconds. */
export const FG_POLL_MS = 15000;

/**
 * Foreground service type(s) requested at runtime. MUST match the
 * android:foregroundServiceType declared by the config plugin.
 */
export const FG_SERVICE_TYPES = ['specialUse'];

/** Vibration pattern (ms) used while the alarm is ringing: wait, buzz, pause... */
export const VIBRATION_PATTERN = [0, 600, 400, 600, 900];
