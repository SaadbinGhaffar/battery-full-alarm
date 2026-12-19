/**
 * React view of billing: configures RevenueCat, keeps the shared access state
 * (accessState) up to date, loads the plans, and exposes purchase/restore.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState } from 'react-native';

import {
  applyCustomer,
  debugSetTrial,
  ensureTrialStarted,
  getAccessState,
  hasAccess,
  isCodeActive,
  isPaywallEnforced,
  isTrialActive,
  loadAccess,
  redeemCode,
  setPro,
  subscribeAccess,
  trialEndsAt,
} from './accessState';
import {
  addCustomerListener,
  configurePurchases,
  fetchCustomer,
  fetchPackages,
  purchase as buyPackage,
  purchasesAvailable,
  restore as restorePurchases,
} from './purchases';
import { cancelTrialNotices, scheduleTrialNotices } from '../services/reminder';

const PremiumContext = createContext(null);

const MAX_TIMEOUT = 2 ** 31 - 1; // longer ones fire at once

/** Re-renders once a minute (and exactly at `until`) so countdowns stay true. */
function useNow(until) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until == null) return undefined;
    const tick = () => setNow(Date.now());
    const left = until - Date.now();
    const interval = setInterval(tick, 60 * 1000);
    const atEnd = setTimeout(tick, Math.min(Math.max(0, left) + 50, MAX_TIMEOUT));
    const sub = AppState.addEventListener('change', (next) => next === 'active' && tick());
    return () => {
      clearInterval(interval);
      clearTimeout(atEnd);
      sub.remove();
    };
  }, [until]);
  return now;
}

export function PremiumProvider({ children }) {
  const access = useSyncExternalStore(subscribeAccess, getAccessState);
  const [ready, setReady] = useState(false); // stored access state is known
  const [customer, setCustomer] = useState(null);
  const [packages, setPackages] = useState([]);

  const applyResult = useCallback((next) => {
    if (!next) return;
    setCustomer(next);
    applyCustomer(next);
  }, []);

  const refreshPackages = useCallback(async () => {
    const next = await fetchPackages();
    if (next.length > 0) setPackages(next);
    return next;
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};

    (async () => {
      await loadAccess();
      if (cancelled) return;
      ensureTrialStarted();
      setReady(true); // don't hold the UI for the network

      if (!configurePurchases()) return;
      unsubscribe = addCustomerListener(applyResult);
      refreshPackages();
      const next = await fetchCustomer();
      if (!cancelled) applyResult(next);
    })();

    // A plan can change outside the app (cancelled, renewed, refunded).
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') fetchCustomer().then((c) => !cancelled && applyResult(c));
    });

    return () => {
      cancelled = true;
      unsubscribe();
      sub.remove();
    };
  }, [applyResult, refreshPackages]);

  const enforced = isPaywallEnforced();
  const endsAt = trialEndsAt(access);
  const now = useNow(access.pro || !enforced ? null : Math.max(endsAt ?? 0, access.codeUntil ?? 0));
  const onTrial = enforced && !access.pro && isTrialActive(access, now);

  // Tell people before the trial runs out, even with the app closed.
  useEffect(() => {
    if (!ready || !enforced) return;
    if (access.pro || access.trialSpent || access.codeUntil) cancelTrialNotices();
    else scheduleTrialNotices(endsAt);
  }, [ready, enforced, access.pro, access.trialSpent, access.codeUntil, endsAt]);

  const purchase = useCallback(
    async (pkg) => {
      const result = await buyPackage(pkg);
      applyResult(result.customer);
      return result;
    },
    [applyResult]
  );

  const restore = useCallback(async () => {
    const result = await restorePurchases();
    applyResult(result.customer);
    return result;
  }, [applyResult]);

  const value = useMemo(
    () => ({
      ready,
      isPro: access.pro,
      hasAccess: hasAccess(access, now),
      /** Free-trial countdown, or null when not on a trial. */
      trial: onTrial ? { endsAt, msLeft: Math.max(0, endsAt - now) } : null,
      /** Time left on an access code, or null. */
      codeMsLeft: enforced && !access.pro && isCodeActive(access, now) ? access.codeUntil - now : null,
      redeemCode,
      /** Active plan details from RevenueCat (null when unknown). */
      plan: access.pro ? customer : null,
      canPurchase: purchasesAvailable(),
      packages,
      purchase,
      restore,
      refreshPackages,
      // Development builds only: exercise every state without a store.
      debug: __DEV__ ? { setPro, setTrial: debugSetTrial } : null,
    }),
    [ready, access, enforced, now, onTrial, endsAt, customer, packages, purchase, restore, refreshPackages]
  );

  return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

export function usePremium() {
  const ctx = useContext(PremiumContext);
  if (!ctx) throw new Error('usePremium must be used within a PremiumProvider');
  return ctx;
}
