/**
 * PIN pad for the anti-theft feature. Two modes:
 *   - "set": choose a PIN, confirm it, store it.
 *   - "enter": verify the PIN to stop the siren / disarm. When used for the siren
 *     it is non-dismissable — the PIN is the only way out.
 * The parent remounts it via `key` each open, so state starts fresh.
 */
import React, { useState } from 'react';
import { Animated, Modal, StyleSheet, Text, View, Vibration } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, jellySurface, spacing, type } from '../theme';
import { PIN_LENGTH } from '../constants';
import { setPin, verifyPin } from '../services/antiTheft';
import { useFlavor } from '../hooks/useFlavor';
import Icon from './jelly/Icon';
import { IconBlob, JellyButton, JellyPressable } from './jelly/Jelly';
import JellyScene from './jelly/JellyScene';
import { useWobble } from './jelly/motion';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

function Dots({ count, error, jelly }) {
  return (
    <View style={styles.dots} accessible accessibilityLabel={`${count} of ${PIN_LENGTH} digits entered`}>
      {Array.from({ length: PIN_LENGTH }).map((_, i) => (
        <View key={i} style={[styles.dot, i < count && jellySurface(jelly), error && styles.dotError]} />
      ))}
    </View>
  );
}

function Key({ label, onPress }) {
  if (label === '') return <View style={styles.key} />;
  return (
    <JellyPressable
      onPress={onPress}
      amount={0.16}
      contentStyle={styles.key}
      accessibilityRole="button"
      accessibilityLabel={label === 'del' ? 'Delete' : label}
    >
      {label === 'del' ? <Icon name="back" size={28} /> : <Text style={styles.keyLabel}>{label}</Text>}
    </JellyPressable>
  );
}

export default function PinModal({ visible, mode = 'enter', title, dismissable = true, onClose, onSuccess }) {
  const insets = useSafeAreaInsets();
  const [entry, setEntry] = useState('');
  const [firstPin, setFirstPin] = useState(null);
  const [error, setError] = useState('');
  const flavor = useFlavor();
  const wobble = useWobble(error, 0.2);

  const finish = async (pin) => {
    if (mode === 'set') {
      if (firstPin == null) {
        setFirstPin(pin);
        setEntry('');
        setError('');
        return;
      }
      if (pin === firstPin) {
        await setPin(pin);
        onSuccess?.();
      } else {
        setError('The PINs didn’t match. Try again.');
        setFirstPin(null);
        setEntry('');
        Vibration.vibrate(200);
      }
      return;
    }
    const ok = await verifyPin(pin);
    if (ok) onSuccess?.();
    else {
      setError('Wrong PIN');
      setEntry('');
      Vibration.vibrate(200);
    }
  };

  const press = (k) => {
    setError('');
    if (k === 'del') {
      setEntry((e) => e.slice(0, -1));
      return;
    }
    setEntry((e) => {
      if (e.length >= PIN_LENGTH) return e;
      const next = e + k;
      if (next.length === PIN_LENGTH) setTimeout(() => finish(next), 120);
      return next;
    });
  };

  const heading = title || (mode === 'set' ? (firstPin == null ? 'Choose a PIN' : 'Repeat the PIN') : 'Enter your PIN');

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismissable ? onClose : undefined}>
      <View style={styles.root}>
        <JellyScene jelly={dismissable ? undefined : 'berry'} fast={!dismissable} />
        <View style={[styles.content, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}>
          <IconBlob icon="lock" jelly={dismissable ? flavor.jelly : 'berry'} size={76} />
          <Text style={styles.title}>{heading}</Text>
          <Animated.View style={{ transform: wobble.transform }}>
            <Dots count={entry.length} error={!!error} jelly={flavor.jelly} />
          </Animated.View>
          <Text style={styles.error}>{error || ' '}</Text>
          <View style={styles.pad}>
            {KEYS.map((k, i) => (
              <Key key={k === '' ? `sp${i}` : k} label={k} onPress={() => press(k)} />
            ))}
          </View>
          {dismissable && <JellyButton small quiet label="Cancel" onPress={onClose} />}
        </View>
      </View>
    </Modal>
  );
}

const KEY_SIZE = 76;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  title: { ...type.title, color: colors.text, marginTop: spacing.lg, marginBottom: spacing.xl },
  dots: { flexDirection: 'row', gap: spacing.lg },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.well, boxShadow: 'inset 0px 2px 5px rgba(0, 0, 0, 0.4)' },
  dotError: { backgroundColor: colors.bad },
  error: { ...type.body, color: colors.bad, marginVertical: spacing.md },
  pad: { width: KEY_SIZE * 3 + spacing.lg * 2, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginBottom: spacing.xl },
  key: { width: KEY_SIZE, height: KEY_SIZE, borderRadius: KEY_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  keyLabel: { ...type.title, fontSize: 28, lineHeight: 34, color: colors.text },
});
