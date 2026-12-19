/**
 * Safe access to the local `ChargedAlarm` Android module (modules/charged-alarm).
 * It's absent on iOS, web and in Expo Go, where every helper returns a neutral
 * value instead of throwing.
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export const NativeAlarm =
  Platform.OS === 'android' ? requireOptionalNativeModule('ChargedAlarm') : null;

/** True when the native alarm (rings in the background) is available. */
export const hasNativeAlarm = !!NativeAlarm;

function call(name, fallback, ...args) {
  if (!NativeAlarm) return fallback;
  try {
    return NativeAlarm[name](...args) ?? fallback;
  } catch {
    return fallback;
  }
}

export const isNativeRinging = () => call('isRinging', false);
export const nativeRingingKind = () => call('ringingKind', null);

/**
 * Battery diagnostics, or null when unavailable. Any field may be null if the
 * phone doesn't report it:
 * { percent, temperature °C, voltage V, currentMa, health, technology, source,
 *   cycles, capacityMah, minutesToFull }
 */
export const readBatteryInfo = () => call('getBatteryInfo', null);

/** False when Android may pause the background alarm to save power. */
export const isUnrestricted = () => call('isUnrestricted', true);
export const openBatterySettings = () => call('openBatterySettings', false);

export const previewTone = (tone, volume) => call('preview', undefined, tone, volume);
export const stopTonePreview = () => call('stopPreview', undefined);

/** The phone's clock setting. */
export const is24Hour = () => call('is24Hour', false);

// ---- Charging display over the lock screen (see LockDisplay.kt) ----------------

export const configureLockDisplay = ({ enabled, minutes = 0, dim = true }) =>
  call('setLockDisplay', undefined, enabled, minutes, dim);
/** Has the user granted "Display over other apps"? */
export const canShowLockDisplay = () => call('canShowLockDisplay', false);
export const openOverlaySettings = () => call('openOverlaySettings', false);
export const isLockDisplayShowing = () => call('isLockDisplayShowing', false);
export const dismissLockDisplay = () => call('dismissLockDisplay', undefined);
export const unlockFromDisplay = () => call('unlockFromDisplay', undefined);

/** Anonymous per-device key that survives a reinstall (null off Android). */
export const getDeviceKey = () => call('getDeviceKey', null);

/** SHA-256 of a text as hex (null off Android). */
export const sha256 = (text) => call('sha256', null, text);
