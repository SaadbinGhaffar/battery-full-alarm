/**
 * Guarded wrapper around react-native-purchases (RevenueCat).
 *
 * The SDK is a native module that isn't present in Expo Go or on web, so it is
 * loaded lazily and only in real builds. Every call is wrapped so the app keeps
 * working when the SDK is unavailable, offline or not configured.
 */
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

import { getDeviceKey } from '../services/nativeAlarm';
import { ENTITLEMENT_ID, getRevenueCatKey } from './premiumConfig';

function loadSdk() {
  if (Platform.OS === 'web') return {};
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return {}; // Expo Go
  try {
    return require('react-native-purchases');
  } catch {
    return {};
  }
}

const sdk = loadSdk();
const Purchases = sdk.default || null;
const LOG_LEVEL = sdk.LOG_LEVEL || null;

/** True when the SDK is present AND a key is configured for this platform. */
export function purchasesAvailable() {
  return !!Purchases && !!getRevenueCatKey(Platform.OS);
}

let configured = false;

/**
 * Configure RevenueCat once; safe to call repeatedly. Resolves true when ready.
 *
 * The customer id is a one-way hash of the device's app-scoped id, so a
 * reinstall finds the same customer again: the plan comes back by itself and
 * the trial doesn't restart. Buying on another phone is covered by "Restore".
 */
export function configurePurchases() {
  if (configured) return true;
  if (!purchasesAvailable()) return false;
  try {
    if (__DEV__ && LOG_LEVEL) Purchases.setLogLevel(LOG_LEVEL.WARN);
    const deviceKey = getDeviceKey();
    Purchases.configure({
      apiKey: getRevenueCatKey(Platform.OS),
      ...(deviceKey ? { appUserID: `charged_${deviceKey}` } : {}),
    });
    configured = true;
    return true;
  } catch {
    return false;
  }
}

function parseDate(value) {
  const ms = Date.parse(value ?? '');
  return Number.isNaN(ms) ? null : ms;
}

/** The parts of RevenueCat's CustomerInfo the app uses. */
function toCustomer(info) {
  const entitlement = info?.entitlements?.active?.[ENTITLEMENT_ID] ?? null;
  return {
    pro: !!entitlement,
    firstSeen: parseDate(info?.firstSeen),
    serverNow: parseDate(info?.requestDate),
    productId: entitlement?.productIdentifier ?? null,
    expiresAt: parseDate(entitlement?.expirationDate),
    willRenew: entitlement?.willRenew ?? false,
  };
}

/**
 * The current customer, or null if it can't be read right now. Null means
 * "unknown", not "no plan": never lock a paying user out over an error.
 */
export async function fetchCustomer() {
  if (!configured) return null;
  try {
    return toCustomer(await Purchases.getCustomerInfo());
  } catch {
    return null;
  }
}

/** Subscribe to customer changes. Returns an unsubscribe function. */
export function addCustomerListener(onChange) {
  if (!configured) return () => {};
  const handler = (info) => onChange(toCustomer(info));
  try {
    Purchases.addCustomerInfoUpdateListener(handler);
  } catch {
    return () => {};
  }
  return () => {
    try {
      Purchases.removeCustomerInfoUpdateListener(handler);
    } catch {
      // ignore
    }
  };
}

/** The current offering's packages, or []. */
export async function fetchPackages() {
  if (!configured) return [];
  try {
    const offerings = await Purchases.getOfferings();
    return offerings?.current?.availablePackages ?? [];
  } catch {
    return [];
  }
}

/** Buy a package. Resolves { customer } | { cancelled } | { pending } | { error }. */
export async function purchase(pkg) {
  if (!configured || !pkg) return { error: new Error('Purchases are not available') };
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { customer: toCustomer(customerInfo) };
  } catch (error) {
    if (error?.userCancelled) return { cancelled: true };
    const codes = sdk.PURCHASES_ERROR_CODE;
    // E.g. cash payments: Google confirms these later and the listener unlocks.
    if (codes && error?.code === codes.PAYMENT_PENDING_ERROR) return { pending: true };
    return { error };
  }
}

/** Restore earlier purchases. Resolves { customer } or { error }. */
export async function restore() {
  if (!configured) return { error: new Error('Purchases are not available') };
  try {
    return { customer: toCustomer(await Purchases.restorePurchases()) };
  } catch (error) {
    return { error };
  }
}
