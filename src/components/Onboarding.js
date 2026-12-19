/**
 * First-run intro: what the app does, what's inside, and how the free trial
 * works. The last page states the terms before anything else happens.
 */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing, type } from '../theme';
import { useFlavor } from '../hooks/useFlavor';
import { TRIAL_DAYS } from '../premium/premiumConfig';
import { usePremium } from '../premium/PremiumProvider';
import { IconBlob, JellyButton, JellyCard } from './jelly/Jelly';
import JellyScene from './jelly/JellyScene';
import JellyTank from './jelly/JellyTank';

const PAGES = [
  {
    percent: 72,
    title: 'Meet Charged',
    body: 'A real alarm that rings the moment your phone is charged, even in silent mode with the screen off. Go on, poke the jelly.',
  },
  {
    percent: 45,
    title: 'Your battery, guarded',
    items: [
      { icon: 'bell', jelly: 'mango', text: 'Full, low and overheat alarms' },
      { icon: 'shield', jelly: 'grape', text: 'A siren if someone pulls your charger' },
      { icon: 'chart', jelly: 'blueberry', text: 'Live temperature, power and health' },
      { icon: 'clock', jelly: 'berry', text: 'Every charge logged, with a habit score' },
    ],
  },
];

/** Shown last, and only when the app actually needs a plan. */
const TRIAL_PAGE = {
  percent: 100,
  title: `${TRIAL_DAYS} days free`,
  items: [
    { icon: 'check', jelly: 'lime', text: 'Everything is unlocked from now on' },
    { icon: 'heart', jelly: 'berry', text: 'No card needed, nothing is charged' },
    { icon: 'bell', jelly: 'mango', text: 'We remind you before the trial ends' },
    { icon: 'lock', jelly: 'grape', text: `After ${TRIAL_DAYS} days, a plan is needed to keep using Charged` },
  ],
};

export default function Onboarding({ onDone }) {
  const insets = useSafeAreaInsets();
  const flavor = useFlavor();
  const { trial } = usePremium();
  const [index, setIndex] = useState(0);
  const pages = trial ? [...PAGES, TRIAL_PAGE] : PAGES;
  const page = pages[Math.min(index, pages.length - 1)];
  const isLast = index >= pages.length - 1;

  return (
    <View style={styles.root}>
      <JellyScene />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.page}>
          <JellyTank percent={page.percent} jelly={isLast && trial ? 'lime' : flavor.jelly} size={page.items ? 170 : 250} charging />
          <Text style={styles.title} accessibilityRole="header">
            {page.title}
          </Text>
          {!!page.body && <Text style={styles.body}>{page.body}</Text>}
          {page.items?.map((item, i) => (
            <JellyCard key={item.text} delay={120 + i * 90} style={styles.item}>
              <IconBlob icon={item.icon} jelly={item.jelly} size={42} />
              <Text style={styles.itemText}>{item.text}</Text>
            </JellyCard>
          ))}
        </View>

        <View style={styles.footer}>
          <View style={styles.dots} accessible accessibilityLabel={`Page ${index + 1} of ${pages.length}`}>
            {pages.map((p, i) => (
              <View key={p.title} style={[styles.dot, i === index && styles.dotOn]} />
            ))}
          </View>
          <JellyButton
            label={!isLast ? 'Next' : trial ? 'Start free trial' : 'Let’s go'}
            jelly={isLast ? 'lime' : undefined}
            onPress={() => (isLast ? onDone() : setIndex(index + 1))}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between', gap: spacing.xl },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  title: { ...type.display, color: colors.text, textAlign: 'center', marginVertical: spacing.sm },
  body: { ...type.heading, fontFamily: type.body.fontFamily, lineHeight: 27, color: colors.textDim, textAlign: 'center' },
  item: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  itemText: { ...type.body, color: colors.text, flex: 1 },
  footer: { gap: spacing.lg },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 9, height: 9, borderRadius: radius.pill, backgroundColor: colors.cardEdge },
  dotOn: { width: 28, backgroundColor: colors.text },
});
