/**
 * Read/write persisted settings outside React (background task, foreground
 * service) and apply one-time migrations.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEY, DEFAULT_SETTINGS, SETTINGS_SCHEMA } from '../constants';

/**
 * Migrations (loadSettings already merges current DEFAULT_SETTINGS *under* the
 * stored values, so new keys arrive with their defaults automatically; this just
 * applies version-specific fixes and stamps the current schema):
 *
 *  - Schema 2: the background alarm (exactBackground) became the default, because
 *    without it the alarm can't ring while the app is closed. Turn it on once for
 *    existing installs; the user can still switch it off afterwards.
 *  - Schema 3: added the low-battery alarm and anti-theft. They default off, so
 *    anti-theft is never left armed across that upgrade.
 *  - Schema 4: tones, overheat alarm, scenes, units (the defaults are enough).
 */
function migrate(stored) {
  if (stored.schema === SETTINGS_SCHEMA) return { settings: stored, changed: false };
  return {
    settings: {
      ...stored,
      exactBackground: stored.schema >= 2 ? stored.exactBackground : true,
      antiTheftEnabled: stored.schema >= 3 ? stored.antiTheftEnabled : false,
      schema: SETTINGS_SCHEMA,
    },
    changed: true,
  };
}

export function saveSettings(settings) {
  return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch(() => {});
}

/** Stored settings merged over defaults. Never throws. */
export async function loadSettings() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const stored = JSON.parse(raw);
    // Keep the stored schema (not the default's) so old data gets migrated.
    const { settings, changed } = migrate({ ...DEFAULT_SETTINGS, ...stored, schema: stored.schema });
    if (changed) await saveSettings(settings);
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}
