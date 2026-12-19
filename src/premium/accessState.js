/**
 * Who may use the app right now, shared *outside* React so the background task
 * and the foreground service follow the same rule as the UI.
 *
 * Access = an active plan, an unfinished free trial, or a reviewer's access code. The trial starts on the
 * first launch. RevenueCat also remembers when this device was first seen, so
 * once online the earlier of the two dates wins: reinstalling or changing the
 * phone's clock doesn't buy a second trial.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { sha256 } from '../services/nativeAlarm';
import { REVIEW_CODE_SHA256, REVIEW_MS, TRIAL_MS } from './premiumConfig';
import { purchasesAvailable } from './purchases';

const ACCESS_KEY = '@charged/access/v1';

const EMPTY = {
  pro: false,
  trialStart: null, // ms
  trialSpent: false, // the server's own clock says the trial is over
  codeUntil: null, // ms, an access code unlocks the app until then
};

let state = EMPTY;
let pendingWrites = 0; // a read must not bring back what a write is replacing
const listeners = new Set();

function commit(patch) {
  const next = { ...state, ...patch };
  if (Object.keys(next).every((key) => next[key] === state[key])) return;
  state = next;
  pendingWrites += 1;
  AsyncStorage.setItem(ACCESS_KEY, JSON.stringify(state))
    .catch(() => {})
    .finally(() => {
      pendingWrites -= 1;
    });
  listeners.forEach((listener) => listener());
}

export function subscribeAccess(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAccessState() {
  return state;
}

/**
 * Is a plan required at all? Not in a release build without a billing key: there
 * would be no way to pay. Development builds always enforce it, for testing.
 */
export function isPaywallEnforced() {
  return __DEV__ || purchasesAvailable();
}

/** When the trial ends (ms), or null before it has started. */
export function trialEndsAt({ trialStart } = state) {
  return trialStart == null ? null : trialStart + TRIAL_MS;
}

export function isTrialActive(s = state, now = Date.now()) {
  if (s.trialSpent || s.trialStart == null) return false;
  return now < trialEndsAt(s);
}

/** Unlocked with an access code? */
export function isCodeActive(s = state, now = Date.now()) {
  return s.codeUntil != null && now < s.codeUntil;
}

/** May the app (and its alarms) be used right now? */
export function hasAccess(s = state, now = Date.now()) {
  return !isPaywallEnforced() || s.pro || isTrialActive(s, now) || isCodeActive(s, now);
}

function commitFromStorage(stored) {
  const next = { ...EMPTY, ...stored };
  if (Object.keys(next).every((key) => next[key] === state[key])) return;
  state = next;
  listeners.forEach((listener) => listener());
}

/** Read the stored state. Background readers call this before `hasAccess()`. */
export async function loadAccess() {
  try {
    const raw = await AsyncStorage.getItem(ACCESS_KEY);
    if (raw && pendingWrites === 0) commitFromStorage(JSON.parse(raw));
  } catch {
    // keep what we have
  }
  return state;
}

/** Start the trial on the first launch. Does nothing afterwards. */
export function ensureTrialStarted() {
  if (state.trialStart == null) commit({ trialStart: Date.now() });
}

export function setPro(pro) {
  commit({ pro: !!pro });
}

/** Unlock with an access code. Returns false when the code is wrong. */
export function redeemCode(text) {
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code || sha256(`charged-access:${code}`) !== REVIEW_CODE_SHA256) return false;
  commit({ codeUntil: Date.now() + REVIEW_MS });
  return true;
}

/** Apply what RevenueCat knows about this customer. */
export function applyCustomer({ pro, firstSeen, serverNow }) {
  const patch = { pro };
  if (firstSeen) {
    patch.trialStart = Math.min(state.trialStart ?? firstSeen, firstSeen);
    if (serverNow && serverNow - firstSeen >= TRIAL_MS) patch.trialSpent = true;
  }
  commit(patch);
}

/** Development only: pretend the trial just started or just ended. */
export function debugSetTrial(active) {
  if (!__DEV__) return;
  commit({ pro: false, trialSpent: false, codeUntil: null, trialStart: active ? Date.now() : Date.now() - TRIAL_MS });
}
