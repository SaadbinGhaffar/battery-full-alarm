/**
 * The charging display designs. Each component fills the space it's given and
 * gets the same props: { width, height, top, bottom, active, percent, charging,
 * jelly, status, estimate, clock }. `top` and `bottom` are the safe margins.
 *
 * Every design shows the time, date, battery level and status, because on the
 * lock screen it stands in for the phone's own clock.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PathOp, Skia, useFont } from '@shopify/react-native-skia';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';

import JellyScene from '../components/jelly/JellyScene';
import JellyTank from '../components/jelly/JellyTank';
import { colors, fonts } from '../theme';
import Scene from './Scene';
import { AURORA, GALAXY, LIQUID, MOONRISE, REACTOR } from './shaders';

const THIN = 'Outfit_200ExtraLight';
const PLAIN = 'Outfit_400Regular';
const TECH = 'ChakraPetch_500Medium';
const TECH_BOLD = 'ChakraPetch_700Bold';

/** Text that keeps its size: these layouts are composed like a poster. */
const Label = (props) => <Text maxFontSizeMultiplier={1} {...props} />;

const percentText = (percent) => (percent == null ? '--' : `${percent}%`);

function Jelly({ width, height, top, bottom, active, percent, charging, jelly, status, estimate, clock }) {
  return (
    <View style={styles.fill}>
      <JellyScene />
      <View style={[styles.column, { paddingTop: top, paddingBottom: bottom }]}>
        <View style={styles.center}>
          <Label style={[styles.jellyTime, { fontSize: width * 0.2, lineHeight: width * 0.23 }]}>{`${clock.hour}:${clock.minute}`}</Label>
          <Label style={styles.jellyDate}>{clock.date}</Label>
        </View>
        <JellyTank percent={percent ?? 0} jelly={jelly} size={Math.min(width * 0.72, height * 0.36)} charging={charging} paused={!active} gentle>
          <Label style={styles.jellyPercent}>{percentText(percent)}</Label>
        </JellyTank>
        <View style={styles.center}>
          <Label style={styles.jellyStatus}>{status}</Label>
          <Label style={styles.jellyDate}>{estimate ?? ' '}</Label>
        </View>
      </View>
    </View>
  );
}

function Aurora({ width, height, top, bottom, status, estimate, clock, ...scene }) {
  const { percent } = scene;
  return (
    <View style={styles.fill}>
      <Scene source={AURORA} width={width} height={height} shrink={2} {...scene} />
      <View pointerEvents="none" style={[styles.overlay, styles.apart, { paddingTop: top, paddingBottom: bottom }]}>
        <View style={styles.center}>
          <Label style={[styles.thin, { fontSize: width * 0.26, lineHeight: width * 0.29 }]}>{`${clock.hour}:${clock.minute}`}</Label>
          <Label style={styles.plain}>{clock.date}</Label>
        </View>
        <View style={styles.center}>
          <Label style={[styles.thin, styles.auroraPercent]}>{percentText(percent)}</Label>
          <Label style={styles.plain}>{status}</Label>
          <Label style={styles.plainDim}>{estimate ?? ' '}</Label>
        </View>
      </View>
    </View>
  );
}

function Moonrise({ width, height, top, bottom, status, estimate, clock, ...scene }) {
  const { percent } = scene;
  const horizon = height / 2 + width * 0.4; // as in the shader
  return (
    <View style={styles.fill}>
      <Scene source={MOONRISE} width={width} height={height} shrink={2} {...scene} />
      <View pointerEvents="none" style={[styles.overlay, styles.center, { top }]}>
        <Label style={[styles.plain, styles.spaced]}>{clock.date}</Label>
      </View>
      <View pointerEvents="none" style={[styles.overlay, styles.center, { top: horizon - width * 0.335 }]}>
        <Label style={[styles.thin, { fontSize: width * 0.21, lineHeight: width * 0.24 }]}>{`${clock.hour}:${clock.minute}`}</Label>
      </View>
      <View pointerEvents="none" style={[styles.overlay, styles.center, styles.end, { paddingBottom: bottom }]}>
        <Label style={[styles.thin, styles.moonPercent]}>{percentText(percent)}</Label>
        <Label style={styles.plain}>{status}</Label>
        <Label style={styles.plainDim}>{estimate ?? ' '}</Label>
      </View>
    </View>
  );
}

function Reactor({ width, height, top, bottom, status, estimate, clock, ...scene }) {
  const { percent } = scene;
  const middle = height / 2 - width * 0.1; // as in the shader
  return (
    <View style={styles.fill}>
      <Scene source={REACTOR} width={width} height={height} shrink={1.4} {...scene} />
      <View pointerEvents="none" style={[styles.core, { top: middle - CORE / 2 }]}>
        <Label style={[styles.techPercent, { fontSize: width * 0.15, lineHeight: width * 0.17 }]}>{percent ?? '--'}</Label>
        <Label style={styles.techSmall}>PERCENT</Label>
      </View>
      <View pointerEvents="none" style={[styles.overlay, styles.center, { top }]}>
        <Label style={[styles.techTime, { fontSize: width * 0.19, lineHeight: width * 0.22 }]}>{`${clock.hour}:${clock.minute}`}</Label>
        <Label style={styles.techSmall}>{clock.date.toUpperCase()}</Label>
      </View>
      <View pointerEvents="none" style={[styles.overlay, styles.center, styles.end, { paddingBottom: bottom }]}>
        <Label style={styles.techStatus}>{status.toUpperCase()}</Label>
        <Label style={styles.techSmall}>{(estimate ?? ' ').toUpperCase()}</Label>
      </View>
    </View>
  );
}

function Galaxy({ width, height, top, bottom, status, estimate, clock, ...scene }) {
  const { percent } = scene;
  return (
    <View style={styles.fill}>
      <Scene source={GALAXY} width={width} height={height} shrink={1.6} {...scene} />
      <View pointerEvents="none" style={[styles.overlay, styles.apart, styles.side, { paddingTop: top, paddingBottom: bottom }]}>
        <Label style={[styles.plain, styles.spaced]}>{clock.date}</Label>
        <View>
          <Label style={[styles.thin, { fontSize: width * 0.31, lineHeight: width * 0.31 }]}>{clock.hour}</Label>
          <Label style={[styles.thin, { fontSize: width * 0.31, lineHeight: width * 0.33 }]}>{clock.minute}</Label>
          <View style={styles.galaxyRow}>
            <Label style={styles.galaxyPercent}>{percentText(percent)}</Label>
            <View style={styles.fill}>
              <Label style={styles.plain}>{status}</Label>
              <Label style={styles.plainDim}>{estimate ?? ' '}</Label>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Outline of the two big numbers, stacked and centered on (cx, cy). */
function digits(font, lines, cx, cy, gap) {
  const boxes = lines.map((line) => Skia.Path.MakeFromText(line, 0, 0, font)?.getBounds());
  if (boxes.some((box) => !box)) return null;
  const tall = Math.max(...boxes.map((box) => box.height));
  const top = cy - tall - gap / 2;
  const [hour, minute] = lines.map((line, i) =>
    Skia.Path.MakeFromText(line, cx - boxes[i].x - boxes[i].width / 2, top + i * (tall + gap) - boxes[i].y, font)
  );
  const path = Skia.Path.MakeFromOp(hour, minute, PathOp.Union);
  return path && { path, span: [top, top + tall * 2 + gap] };
}

function Liquid({ width, height, top, bottom, status, estimate, clock, ...scene }) {
  const { percent } = scene;
  // Two lines of digits between the date and the percentage
  const room = height - top - bottom - 130;
  const size = Math.min(width * 0.82, room * 0.6);
  const middle = top + 34 + room / 2;
  const font = useFont(Fredoka_700Bold, size);
  const { hour, minute } = clock;
  const shape = useMemo(
    () => font && digits(font, [hour.padStart(2, '0'), minute], width / 2, middle, size * 0.1),
    [font, hour, minute, width, middle, size]
  );
  const extra = useMemo(() => ({ span: shape?.span ?? [0, 1] }), [shape]);
  return (
    <View style={[styles.fill, styles.black]}>
      {!!shape && <Scene source={LIQUID} width={width} height={height} shape={shape.path} extra={extra} {...scene} />}
      <View pointerEvents="none" style={[styles.overlay, styles.apart, { paddingTop: top, paddingBottom: bottom }]}>
        <Label style={styles.liquidDate}>{clock.date}</Label>
        <View style={styles.center}>
          <Label style={styles.liquidPercent}>{percentText(percent)}</Label>
          <Label style={styles.jellyDate}>{[status, estimate].filter(Boolean).join(' · ')}</Label>
        </View>
      </View>
    </View>
  );
}

/** Keys are stored in the user's settings. */
export const DISPLAYS = [
  { key: 'jelly', name: 'Jelly', tagline: 'The wobbly classic. Poke it!', Component: Jelly },
  { key: 'aurora', name: 'Aurora', tagline: 'Lights that climb as you charge', Component: Aurora },
  { key: 'moonrise', name: 'Moonrise', tagline: 'Grows full with your battery', Component: Moonrise },
  { key: 'reactor', name: 'Reactor', tagline: 'An energy core powering up', Component: Reactor },
  { key: 'galaxy', name: 'Galaxy', tagline: 'Spreads with every percent', Component: Galaxy },
  { key: 'liquid', name: 'Liquid clock', tagline: 'Big digits filling up with jelly', Component: Liquid },
];

const CORE = 110; // height of the text inside the reactor
const shadow = { textShadowColor: 'rgba(0, 0, 20, 0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 10 };

const styles = StyleSheet.create({
  fill: { flex: 1 },
  black: { backgroundColor: '#000000' },
  overlay: { ...StyleSheet.absoluteFill },
  column: { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
  apart: { justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  end: { justifyContent: 'flex-end' },
  side: { paddingHorizontal: 28 },

  jellyTime: { fontFamily: fonts.bold, color: colors.text, includeFontPadding: false },
  jellyDate: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, color: colors.textDim, textAlign: 'center' },
  jellyPercent: { fontFamily: fonts.bold, fontSize: 78, lineHeight: 88, color: colors.text, includeFontPadding: false, ...shadow },
  jellyStatus: { fontFamily: fonts.semibold, fontSize: 24, lineHeight: 32, color: colors.text, textAlign: 'center' },

  thin: { fontFamily: THIN, color: '#FFFFFF', includeFontPadding: false, ...shadow },
  plain: { fontFamily: PLAIN, fontSize: 17, lineHeight: 25, color: '#FFFFFF', ...shadow },
  plainDim: { fontFamily: PLAIN, fontSize: 15, lineHeight: 22, color: 'rgba(255, 255, 255, 0.78)', ...shadow },
  spaced: { letterSpacing: 1 },
  auroraPercent: { fontSize: 60, lineHeight: 68 },
  moonPercent: { fontSize: 64, lineHeight: 72 },

  core: { position: 'absolute', left: 0, right: 0, height: CORE, alignItems: 'center', justifyContent: 'center' },
  techTime: { fontFamily: TECH, color: '#FFFFFF', includeFontPadding: false, letterSpacing: 2 },
  techPercent: { fontFamily: TECH_BOLD, color: '#FFFFFF', includeFontPadding: false },
  techStatus: { fontFamily: TECH_BOLD, fontSize: 19, lineHeight: 28, color: '#FFFFFF', letterSpacing: 2, textAlign: 'center' },
  techSmall: { fontFamily: TECH, fontSize: 13, lineHeight: 20, color: 'rgba(255, 255, 255, 0.75)', letterSpacing: 2, textAlign: 'center' },

  galaxyRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 },
  galaxyPercent: { fontFamily: PLAIN, fontSize: 40, lineHeight: 48, color: '#FFFFFF', ...shadow },

  liquidDate: { fontFamily: fonts.medium, fontSize: 19, lineHeight: 26, color: colors.textDim, textAlign: 'center' },
  liquidPercent: { fontFamily: fonts.bold, fontSize: 44, lineHeight: 52, color: colors.text },
});
