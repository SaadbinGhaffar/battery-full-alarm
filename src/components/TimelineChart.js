/**
 * One measure over time (battery level, or temperature), drawn as a single line
 * with the charging periods shaded behind it. Drag across it to read any moment.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { colors, glassSurface, radius, spacing, type } from '../theme';
import { chargingSpans } from '../services/insights';
import { formatClock } from '../utils/format';

const PLOT_H = 130;
const AXIS_W = 44;
const PAD = 8; // keeps the line and markers inside the canvas
const GAP_MS = 45 * 60 * 1000; // no readings for this long: break the line

function linePath(points) {
  let path = '';
  points.forEach((p, i) => {
    const jump = i === 0 || p.t - points[i - 1].t > GAP_MS;
    path += `${jump ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  });
  return path;
}

/**
 * `pick(sample)` returns the value to plot (null = skip), `domain` is [low, high]
 * and `ticks` the labelled gridlines, all in the same unit.
 */
export default function TimelineChart({ title, samples, from, to, pick, domain, ticks, format, color }) {
  const [width, setWidth] = useState(0);
  const [touchX, setTouchX] = useState(null);
  const plotW = Math.max(0, width - AXIS_W);

  const { points, spans, yOf } = useMemo(() => {
    const [low, high] = domain;
    const xOf = (t) => PAD + ((t - from) / (to - from)) * (plotW - PAD * 2);
    const toY = (v) => PAD + (1 - (v - low) / (high - low)) * (PLOT_H - PAD * 2);
    const visible = samples.filter((s) => s.t >= from && s.t <= to);
    return {
      yOf: toY,
      points: visible
        .filter((s) => pick(s) != null)
        .map((s) => ({ t: s.t, charging: !!s.c, value: pick(s), x: xOf(s.t), y: toY(pick(s)) })),
      spans: chargingSpans(visible).map(([a, b]) => ({ x: xOf(a), w: Math.max(2, xOf(b) - xOf(a)) })),
    };
  }, [samples, from, to, pick, domain, plotW]);

  const selected =
    touchX == null || points.length === 0
      ? null
      : points.reduce((best, p) => (Math.abs(p.x - touchX) < Math.abs(best.x - touchX) ? p : best));
  const shown = selected ?? points.at(-1);

  const onTouch = (e) => setTouchX(e.nativeEvent.locationX);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {shown && (
          <Text style={styles.reading}>
            {format(shown.value)}
            <Text style={styles.when}>{`  ${selected ? formatClock(shown.t) : 'latest'}${shown.charging ? ' · charging' : ''}`}</Text>
          </Text>
        )}
      </View>

      <View
        style={styles.plot}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={shown ? `${title} chart, latest ${format(points.at(-1).value)}` : `${title} chart, no data yet`}
      >
        <View style={styles.axis}>
          {ticks.map((tick) => (
            <Text key={tick} style={[styles.tick, { top: yOf(tick) - 8 }]} maxFontSizeMultiplier={1}>
              {format(tick, true)}
            </Text>
          ))}
        </View>
        {plotW > 0 && (
          <View
            style={{ width: plotW, height: PLOT_H }}
            onStartShouldSetResponder={() => points.length > 0}
            onMoveShouldSetResponder={() => points.length > 0}
            onResponderGrant={onTouch}
            onResponderMove={onTouch}
            onResponderRelease={() => setTouchX(null)}
            onResponderTerminate={() => setTouchX(null)}
          >
            <View pointerEvents="none">
              <Svg width={plotW} height={PLOT_H}>
                {spans.map((s) => (
                  <Rect key={s.x} x={s.x} y={0} width={s.w} height={PLOT_H} rx={6} fill={colors.good} fillOpacity={0.16} />
                ))}
                {ticks.map((tick) => (
                  <Line key={tick} x1={0} x2={plotW} y1={yOf(tick)} y2={yOf(tick)} stroke={colors.line} strokeWidth={1} />
                ))}
                <Path d={linePath(points)} stroke={color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                {selected && (
                  <Line x1={selected.x} x2={selected.x} y1={0} y2={PLOT_H} stroke={colors.textDim} strokeWidth={1} />
                )}
                {shown && <Circle cx={shown.x} cy={shown.y} r={5} fill={color} stroke={colors.sheet} strokeWidth={2} />}
              </Svg>
            </View>
            {points.length < 2 && <Text style={styles.empty}>Collecting data…</Text>}
          </View>
        )}
      </View>

      <View style={styles.times}>
        <Text style={styles.time}>{formatClock(from)}</Text>
        <Text style={styles.time}>{formatClock((from + to) / 2)}</Text>
        <Text style={styles.time}>Now</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...glassSurface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: spacing.md },
  title: { ...type.body, color: colors.textDim },
  reading: { ...type.heading, color: colors.text },
  when: { ...type.small, color: colors.textMuted },
  plot: { flexDirection: 'row', height: PLOT_H },
  axis: { width: AXIS_W },
  tick: { ...type.label, lineHeight: 16, color: colors.textMuted, position: 'absolute', right: spacing.sm },
  empty: { ...type.small, color: colors.textMuted, position: 'absolute', left: 0, right: 0, top: PLOT_H / 2 - 10, textAlign: 'center' },
  times: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: AXIS_W },
  time: { ...type.label, color: colors.textMuted },
});
