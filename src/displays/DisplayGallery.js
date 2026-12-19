/**
 * The charging display inside the app, and the place to choose one. Swipe
 * between the designs; tap to hide the controls and just enjoy it.
 */
import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JellyButton, JellyIconButton } from '../components/jelly/Jelly';
import { JellySwitch } from '../components/jelly/controls';
import { useLockDisplay } from '../hooks/useLockDisplay';
import { useSettings } from '../hooks/useSettings';
import { colors, radius, spacing, type } from '../theme';
import DisplayView from './DisplayView';
import { DISPLAYS } from './designs';

const INSET_TOP = 64;

function Gallery({ battery, inFront, onClose }) {
  const { width } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const lock = useLockDisplay();
  const [first] = useState(() => Math.max(0, DISPLAYS.findIndex((d) => d.key === settings.display)));
  const [index, setIndex] = useState(first);
  const [controls, setControls] = useState(true);
  const [panel, setPanel] = useState(230); // its height, so the designs stay clear of it

  const current = DISPLAYS[index];
  const chosen = current.key === settings.display;
  const inset = controls ? { top: INSET_TOP, bottom: panel - safe.bottom + spacing.md } : undefined;

  const onScroll = (e) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index && DISPLAYS[next]) setIndex(next);
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={DISPLAYS}
        keyExtractor={(d) => d.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={first}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        initialNumToRender={1}
        windowSize={3}
        onScroll={onScroll}
        scrollEventThrottle={32}
        extraData={[index, battery, controls, panel, inFront]}
        renderItem={({ item, index: i }) => (
          <Pressable
            style={{ width }}
            onPress={() => setControls((c) => !c)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name} display. Battery ${battery.percent ?? 'unknown'} percent, ${battery.status}`}
            accessibilityHint="Shows or hides the controls"
          >
            <DisplayView design={item.key} battery={battery} active={inFront && i === index} inset={inset} />
          </Pressable>
        )}
      />

      {controls && (
        <>
          <View style={[styles.close, { top: safe.top + spacing.sm }]}>
            <JellyIconButton icon="close" onPress={onClose} accessibilityLabel="Close display" />
          </View>
          <View
            style={[styles.panel, { paddingBottom: safe.bottom + spacing.md }]}
            onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))}
          >
            <View style={styles.row}>
              <View style={styles.text}>
                <Text style={styles.name} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
                  {current.name}
                </Text>
                <Text style={styles.tagline} maxFontSizeMultiplier={1.2}>
                  {current.tagline}
                </Text>
              </View>
              <JellyButton
                small
                quiet={chosen}
                icon={chosen ? 'check' : undefined}
                label={chosen ? 'In use' : 'Use this'}
                onPress={() => update({ display: current.key })}
                accessibilityLabel={chosen ? `${current.name} is in use` : `Use ${current.name}`}
              />
            </View>
            <View style={styles.dots} accessible accessibilityLabel={`Design ${index + 1} of ${DISPLAYS.length}`}>
              {DISPLAYS.map((d, i) => (
                <View key={d.key} style={[styles.dot, i === index && styles.dotOn]} />
              ))}
            </View>
            {lock.available && (
              <View style={[styles.row, styles.lock]}>
                <View style={styles.text}>
                  <Text style={styles.lockTitle} maxFontSizeMultiplier={1.2}>
                    Show on lock screen
                  </Text>
                  <Text style={styles.tagline} maxFontSizeMultiplier={1.2}>
                    While your phone is charging
                  </Text>
                </View>
                <JellySwitch value={lock.on} onValueChange={lock.toggle} accessibilityLabel="Show on lock screen while charging" />
              </View>
            )}
          </View>
        </>
      )}
    </View>
  );
}

/** `battery`: { percent, charging, jelly, status, estimate }. */
export default function DisplayGallery({ visible, battery, inFront, onClose }) {
  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Gallery battery={battery} inFront={inFront} onClose={onClose} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  close: { position: 'absolute', right: spacing.lg },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(24, 12, 54, 0.9)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
  name: { ...type.title, color: colors.text },
  tagline: { ...type.small, color: colors.textDim },
  dots: { flexDirection: 'row', alignSelf: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  dotOn: { width: 22, backgroundColor: colors.text },
  lock: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.md },
  lockTitle: { ...type.body, color: colors.text },
});
