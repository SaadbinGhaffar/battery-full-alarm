/**
 * Plan picker. `Paywall` is the full screen shown once the free trial is over
 * (no way around it); `PaywallModal` is the same screen opened during the trial,
 * with a close button. Prices always come live from Google Play via RevenueCat.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, glassSurface, jellies, jellySurface, radius, spacing, type, wellSurface } from '../theme';
import { useFlavor } from '../hooks/useFlavor';
import { HIGHLIGHT_PACKAGE, PACKAGE_ORDER, PLAN_FEATURES, PRIVACY_URL, TERMS_URL } from '../premium/premiumConfig';
import { usePremium } from '../premium/PremiumProvider';
import { formatCountdown } from '../utils/format';
import Icon from './jelly/Icon';
import { IconBlob, JellyButton, JellyCard, JellyIconButton, JellyPressable } from './jelly/Jelly';
import JellyScene from './jelly/JellyScene';
import JellySheet from './jelly/JellySheet';
import JellyTank from './jelly/JellyTank';

const PLANS = {
  ANNUAL: { title: 'Yearly', per: '/ year' },
  MONTHLY: { title: 'Monthly', per: '/ month' },
  LIFETIME: { title: 'Lifetime', per: 'once' },
};

function orderPackages(packages) {
  const rank = (p) => {
    const i = PACKAGE_ORDER.indexOf(p.identifier);
    return i < 0 ? PACKAGE_ORDER.length : i;
  };
  return [...packages].sort((a, b) => rank(a) - rank(b));
}

/** "Save 72%" for the yearly plan, worked out from the real monthly price. */
function yearlySaving(packages) {
  const price = (kind) => packages.find((p) => p.packageType === kind)?.product?.price;
  const monthly = price('MONTHLY');
  const annual = price('ANNUAL');
  if (!monthly || !annual) return null;
  const saving = Math.round((1 - annual / (monthly * 12)) * 100);
  return saving >= 5 ? `Save ${saving}%` : null;
}

function detailFor(pkg) {
  if (pkg.packageType === 'LIFETIME') return 'Pay once, keep it forever';
  if (pkg.packageType === 'ANNUAL' && pkg.product.pricePerMonthString) {
    return `Just ${pkg.product.pricePerMonthString} a month`;
  }
  return 'Cancel anytime';
}

function PlanCard({ pkg, selected, badge, onPress }) {
  const flavor = useFlavor();
  const plan = PLANS[pkg.packageType] ?? { title: pkg.product.title, per: '' };
  const ink = selected && { color: jellies[flavor.jelly].ink };
  return (
    <JellyPressable
      jelly={selected ? flavor.jelly : undefined}
      gloss={false}
      amount={0.05}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${plan.title}, ${pkg.product.priceString} ${plan.per}. ${detailFor(pkg)}`}
      contentStyle={styles.plan}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected && <Icon name="check" size={18} color={jellies[flavor.jelly].deep} />}
      </View>
      <View style={styles.planText}>
        <View style={styles.planHead}>
          <Text style={[styles.planTitle, ink]}>{plan.title}</Text>
          {!!badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.planDetail, ink]}>{detailFor(pkg)}</Text>
      </View>
      <View style={styles.priceBox}>
        <Text style={[styles.price, ink]}>{pkg.product.priceString}</Text>
        <Text style={[styles.per, ink]}>{plan.per}</Text>
      </View>
    </JellyPressable>
  );
}

function LinkText({ label, onPress }) {
  return (
    <Text style={styles.link} onPress={onPress} accessibilityRole="link" suppressHighlighting>
      {label}
    </Text>
  );
}

/** Where a Google Play reviewer types the access code (see REVIEW_CODE_SHA256). */
function AccessCode({ onUnlocked }) {
  const { redeemCode } = usePremium();
  const input = useRef(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    if (!redeemCode(code)) {
      setWrong(true);
      return;
    }
    setOpen(false);
    onUnlocked?.();
  };
  return (
    <View style={styles.links}>
      <LinkText label="Have an access code?" onPress={() => setOpen(true)} />
      <JellySheet visible={open} title="Access code" onClose={() => setOpen(false)} onShow={() => input.current?.focus()}>
        <View style={styles.code}>
          <TextInput
            ref={input}
            style={styles.codeInput}
            value={code}
            onChangeText={(text) => {
              setCode(text);
              setWrong(false);
            }}
            onSubmitEditing={submit}
            placeholder="Type your code"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={40}
            returnKeyType="done"
            submitBehavior="submit"
            accessibilityLabel="Access code"
          />
          {wrong && <Text style={styles.codeError}>That code isn’t right. Please check it and try again.</Text>}
          <JellyButton label="Unlock" disabled={!code.trim()} onPress={submit} />
        </View>
      </JellySheet>
    </View>
  );
}

export default function Paywall({ onClose }) {
  const insets = useSafeAreaInsets();
  const flavor = useFlavor();
  const { packages, trial, purchase, restore, refreshPackages, canPurchase, debug } = usePremium();
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(canPurchase && packages.length === 0);

  useEffect(() => {
    let active = true;
    refreshPackages().finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [refreshPackages]);

  const ordered = orderPackages(packages);
  const selected =
    ordered.find((p) => p.identifier === picked) ??
    ordered.find((p) => p.identifier === HIGHLIGHT_PACKAGE) ??
    ordered[0];
  const saving = yearlySaving(packages);

  const retry = () => {
    setLoading(true);
    refreshPackages().finally(() => setLoading(false));
  };

  const buy = async () => {
    setBusy(true);
    const result = await purchase(selected);
    setBusy(false);
    if (result.customer?.pro) onClose?.();
    else if (result.pending) {
      Alert.alert('Payment pending', 'Google Play is still confirming your payment. Charged unlocks by itself once it’s done.');
    } else if (!result.cancelled) {
      Alert.alert('Purchase didn’t go through', 'You were not given access yet. Please check your connection and try again.');
    }
  };

  const onRestore = async () => {
    setBusy(true);
    const result = await restore();
    setBusy(false);
    if (result.customer?.pro) onClose?.();
    else if (result.error) Alert.alert('Couldn’t restore', 'Please check your connection and try again.');
    else Alert.alert('Nothing to restore', 'There’s no active plan on this Google Play account.');
  };

  const isLifetime = selected?.packageType === 'LIFETIME';

  return (
    <View style={styles.root}>
      <JellyScene />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        {onClose && <JellyIconButton icon="close" onPress={onClose} accessibilityLabel="Close" style={styles.close} />}

        <View style={styles.hero}>
          <JellyTank percent={trial || onClose ? 80 : 8} jelly={trial || onClose ? flavor.jelly : 'berry'} size={150} charging={!!trial} />
          <Text style={styles.title} accessibilityRole="header">
            {trial || onClose ? 'Keep it Charged' : 'Your free trial is over'}
          </Text>
          <Text style={styles.sub}>
            {trial ? `${formatCountdown(trial.msLeft)} left in your free trial` : 'Pick a plan to switch your alarms back on'}
          </Text>
        </View>

        <JellyCard style={styles.features}>
          {PLAN_FEATURES.map((f) => (
            <View key={f.text} style={styles.feature}>
              <IconBlob icon={f.icon} jelly={f.jelly} size={34} />
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          ))}
        </JellyCard>

        {selected ? (
          <>
            <View style={styles.plans} accessibilityRole="radiogroup">
              {ordered.map((pkg) => (
                <PlanCard
                  key={pkg.identifier}
                  pkg={pkg}
                  selected={pkg === selected}
                  badge={pkg.packageType === 'ANNUAL' ? saving : null}
                  onPress={() => setPicked(pkg.identifier)}
                />
              ))}
            </View>
            <JellyButton
              jelly="lime"
              label={busy ? 'Please wait…' : isLifetime ? 'Buy lifetime' : 'Subscribe'}
              disabled={busy}
              onPress={buy}
            />
            <Text style={styles.fine}>
              {isLifetime
                ? `One payment of ${selected.product.priceString}. No subscription.`
                : `${selected.product.priceString} ${PLANS[selected.packageType]?.per ?? ''}, charged to your Google Play account today. Renews automatically until you cancel in Google Play.`}
            </Text>
          </>
        ) : loading ? (
          <View style={styles.status}>
            <ActivityIndicator color={colors.text} />
            <Text style={styles.statusText}>Loading plans…</Text>
          </View>
        ) : (
          <View style={styles.status}>
            <Text style={styles.statusText}>Couldn’t load the plans. Check your connection and try again.</Text>
            <JellyButton small label="Try again" onPress={retry} />
          </View>
        )}

        <View style={styles.links}>
          <LinkText label="Restore" onPress={busy ? undefined : onRestore} />
          <LinkText label="Terms" onPress={() => Linking.openURL(TERMS_URL)} />
          <LinkText label="Privacy" onPress={() => Linking.openURL(PRIVACY_URL)} />
        </View>

        <AccessCode onUnlocked={onClose} />

        {debug && (
          <View style={styles.links}>
            <LinkText label="Dev: unlock" onPress={() => debug.setPro(true)} />
            <LinkText label="Dev: new trial" onPress={() => debug.setTrial(true)} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

export function PaywallModal({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Paywall onClose={onClose} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg, gap: spacing.lg },
  close: { alignSelf: 'flex-end' },

  hero: { alignItems: 'center' },
  title: { ...type.display, color: colors.text, textAlign: 'center', marginTop: spacing.lg },
  sub: { ...type.body, color: colors.textDim, textAlign: 'center', marginTop: spacing.xs },

  features: { gap: spacing.md },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  featureText: { ...type.body, color: colors.text, flex: 1 },

  plans: { gap: spacing.md },
  plan: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 80, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.lg },
  radio: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: '#FFFFFF' },
  planText: { flex: 1 },
  planHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  planTitle: { ...type.heading, color: colors.text },
  planDetail: { ...type.small, color: colors.textDim },
  priceBox: { alignItems: 'flex-end' },
  price: { ...type.heading, color: colors.text },
  per: { ...type.small, color: colors.textMuted },
  badge: { ...jellySurface('lime', { glow: false }), borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  badgeText: { ...type.label, color: jellies.lime.ink },

  fine: { ...type.small, color: colors.textDim, textAlign: 'center' },
  status: { ...glassSurface, borderRadius: radius.lg, alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  statusText: { ...type.body, color: colors.text, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  code: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.md, paddingHorizontal: spacing.lg },
  codeInput: { ...type.heading, ...wellSurface, color: colors.text, alignSelf: 'stretch', textAlign: 'center', borderRadius: radius.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  codeError: { ...type.small, color: colors.bad, textAlign: 'center' },
  link: { ...type.body, color: colors.textDim, paddingVertical: spacing.md },
});
