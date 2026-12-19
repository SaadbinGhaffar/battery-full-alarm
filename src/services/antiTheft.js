/**
 * Anti-theft PIN storage.
 *
 * The PIN gates disarming the anti-theft siren. It is a *local deterrent*, not a
 * security credential, so it is stored as a lightweight salted hash (FNV-1a)
 * rather than in plain text — enough that a casual look at storage doesn't reveal
 * it, without pretending to be cryptographically strong.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { PIN_KEY } from '../constants';

const SALT = 'charged::antitheft::v1';

function hashPin(pin) {
  // FNV-1a over the salted PIN → hex string.
  let h = 0x811c9dc5;
  const input = `${SALT}:${pin}`;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

/** Store (overwrite) the anti-theft PIN. */
export async function setPin(pin) {
  try {
    await AsyncStorage.setItem(PIN_KEY, hashPin(String(pin)));
    return true;
  } catch {
    return false;
  }
}

/** Has a PIN been set? */
export async function hasPin() {
  try {
    return !!(await AsyncStorage.getItem(PIN_KEY));
  } catch {
    return false;
  }
}

/** True if `pin` matches the stored PIN. */
export async function verifyPin(pin) {
  try {
    const stored = await AsyncStorage.getItem(PIN_KEY);
    return !!stored && stored === hashPin(String(pin));
  } catch {
    return false;
  }
}

/** Remove the stored PIN. */
export async function clearPin() {
  try {
    await AsyncStorage.removeItem(PIN_KEY);
  } catch {
    // ignore
  }
}
