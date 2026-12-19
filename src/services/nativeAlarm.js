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

/** Anonymous per-device key that survives a reinstall (null off Android). */
export const getDeviceKey = () => call('getDeviceKey', null);
