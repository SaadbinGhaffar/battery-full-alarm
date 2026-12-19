/**
 * Battery insights: live diagnostics, charts of the last hours, and the log of
 * past charges with a habit score and CSV export.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { colors, glassSurface, jellies, jellySurface, radius, spacing, type } from '../theme';
import { DESIGN_CAPACITY, WARM_C } from '../constants';
import { useSettings } from '../hooks/useSettings';
import { clearHistory, getHistory, getSamples } from '../services/history';
import { habitScore, healthPercent, sessionsToCsv, summarize } from '../services/insights';
import { hasNativeAlarm } from '../services/nativeAlarm';
import { formatDateTime, formatDuration, formatTemp } from '../utils/format';
import TimelineChart from './TimelineChart';
import Icon from './jelly/Icon';
import { JellyButton } from './jelly/Jelly';
import JellySheet, { SHEET_BOTTOM } from './jelly/JellySheet';
import JellyTank from './jelly/JellyTank';
import { JellySegments, Section, StepperRow } from './jelly/controls';

const TABS = [
  { key: 'live', label: 'Live' },
  { key: 'charts', label: 'Charts' },
  { key: 'log', label: 'Log' },
];
const RANGES = [6, 24, 48]; // hours
const HOUR_MS = 60 * 60 * 1000;

const HEALTH = {
  good: { label: 'Good', color: colors.good },
  cold: { label: 'Cold', color: colors.warm },
  overheat: { label: 'Too hot', color: colors.bad },
  overvoltage: { label: 'High voltage', color: colors.bad },
  dead: { label: 'Dead', color: colors.bad },
  failure: { label: 'Fault', color: colors.bad },
};
const SOURCES = { ac: 'Wall', usb: 'USB', wireless: 'Wireless', dock: 'Dock' };

function Tile({ label, value, color = colors.text }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value ?? 'not reported'}`}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[styles.tileValue, { color: value == null ? colors.textMuted : color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value ?? 'N/A'}
      </Text>
    </View>
  );
}

function LiveTab({ info }) {
  const { settings, update } = useSettings();
  if (!info) {
    return <Text style={styles.empty}>Live diagnostics need the Android version of Charged.</Text>;
  }
  const health = HEALTH[info.health];
  const watts = info.currentMa && info.voltage ? (info.currentMa / 1000) * info.voltage : null;
  const percent = healthPercent(info.capacityMah, settings.designCapacity);
  const capacity = info.capacityMah ? `${Math.round(info.capacityMah)} mAh` : null;

  return (
    <>
      <View style={styles.tiles}>
        <Tile
          label="Temperature"
          value={info.temperature == null ? null : formatTemp(info.temperature, settings.fahrenheit)}
          color={info.temperature >= WARM_C ? colors.bad : colors.good}
        />
        <Tile label="Condition" value={health?.label} color={health?.color} />
        <Tile label={info.source ? 'Power in' : 'Power use'} value={watts == null ? null : `${watts.toFixed(1)} W`} />
        <Tile label="Current" value={info.currentMa == null ? null : `${Math.round(info.currentMa)} mA`} />
        <Tile label="Voltage" value={info.voltage == null ? null : `${info.voltage.toFixed(2)} V`} />
        <Tile label="Source" value={SOURCES[info.source] ?? 'Battery'} />
        <Tile label="Charge cycles" value={info.cycles == null ? null : String(info.cycles)} />
        <Tile label="Chemistry" value={info.technology} />
      </View>

      <Section title="Battery health">
        <View style={styles.healthBox}>
          <View style={styles.healthHead}>
            <Text style={styles.healthValue}>{percent == null ? '--' : `${percent}%`}</Text>
            <Text style={styles.healthNote}>
              {capacity
                ? `Holds about ${capacity} when full today.`
                : 'Estimated once the battery is above 20% (not every phone reports it).'}
            </Text>
          </View>
          <Text style={styles.hint}>
            {percent == null
              ? 'Set the capacity from your phone’s spec sheet below to see its health.'
              : 'An estimate from your phone’s fuel gauge. Most accurate when nearly full.'}
          </Text>
        </View>
        <StepperRow
          title="When new"
          value={settings.designCapacity ?? 5000}
          {...DESIGN_CAPACITY}
          format={(v) => (settings.designCapacity == null ? 'Set' : `${v}`)}
          onChange={(v) => update({ designCapacity: settings.designCapacity == null ? 5000 : v })}
        />
      </Section>
    </>
  );
}

const LEVEL_DOMAIN = [0, 100];
const LEVEL_TICKS = [0, 50, 100];
const TEMP_DOMAIN = [15, 50];
const TEMP_TICKS = [20, 30, 40, 50];
const pickLevel = (s) => s.p;
const pickTemp = (s) => s.k ?? null;
const formatLevel = (v) => `${v}%`;

function ChartsTab({ samples, loadedAt }) {
  const { settings } = useSettings();
  const [hours, setHours] = useState(24);
  const from = loadedAt - hours * HOUR_MS;
  const formatT = useCallback(
    (v, axis) => formatTemp(v, settings.fahrenheit, axis ? 0 : 1),
    [settings.fahrenheit]
  );

  return (
    <View style={styles.stack}>
      <JellySegments
        accessibilityLabel="Time range"
        options={RANGES.map((h) => ({ key: h, label: `${h}h`, accessibilityLabel: `Last ${h} hours` }))}
        value={hours}
        onChange={setHours}
      />
      <TimelineChart
        title="Battery level"
        samples={samples}
        from={from}
        to={loadedAt}
        pick={pickLevel}
        domain={LEVEL_DOMAIN}
        ticks={LEVEL_TICKS}
        format={formatLevel}
        color={jellies.blueberry.base}
      />
      {hasNativeAlarm && (
        <TimelineChart
          title="Temperature"
          samples={samples}
          from={from}
          to={loadedAt}
          pick={pickTemp}
          domain={TEMP_DOMAIN}
          ticks={TEMP_TICKS}
          format={formatT}
          color={jellies.mango.base}
        />
      )}
      <View style={styles.legend}>
        <View style={styles.legendSwatch} />
        <Text style={styles.hint}>Plugged in. Drag on a chart to read any moment.</Text>
      </View>
    </View>
  );
}

function SessionRow({ item, fahrenheit }) {
  return (
    <View style={styles.session}>
      <View style={styles.sessionLine}>
        <Text style={styles.date}>{formatDateTime(item.startedAt)}</Text>
        {item.reachedTarget && (
          <View style={styles.badge}>
            <Icon name="check" size={13} color={jellies.lime.ink} />
            <Text style={styles.badgeText}>Target</Text>
          </View>
        )}
      </View>
      <View style={styles.sessionLine}>
        <Text style={styles.range}>
          {`${item.startPercent}%  →  `}
          <Text style={{ color: colors.good }}>{`${item.endPercent}%`}</Text>
        </Text>
        <Text style={styles.date}>
          {formatDuration(item.durationMs)}
          {item.maxTemp != null ? ` · ${formatTemp(item.maxTemp, fahrenheit, 0)}` : ''}
        </Text>
      </View>
    </View>
  );
}

function LogTab({ sessions, onCleared }) {
  const { settings } = useSettings();
  const score = useMemo(() => habitScore(sessions), [sessions]);
  const stats = useMemo(() => summarize(sessions), [sessions]);

  if (!stats) {
    return (
      <View style={styles.emptyLog}>
        <JellyTank percent={14} jelly="grape" size={170} charging />
        <Text style={styles.empty}>
          No charges yet. Plug in, and once you unplug, the charge shows up here with your habit score.
        </Text>
      </View>
    );
  }

  const onExport = async () => {
    try {
      const file = new File(Paths.cache, 'charged-history.csv');
      if (file.exists) file.delete();
      file.create();
      await file.write(sessionsToCsv(sessions));
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
        dialogTitle: 'Export charge history',
      });
    } catch {
      Alert.alert('Export failed', 'The history couldn’t be exported. Please try again.');
    }
  };

  const onClear = () => {
    Alert.alert('Clear history?', 'This permanently removes every logged charge and chart.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => clearHistory().then(onCleared) },
    ]);
  };

  return (
    <View style={styles.stack}>
      <View style={styles.score}>
        <JellyTank percent={score.score} jelly={score.score >= 65 ? 'lime' : score.score >= 45 ? 'mango' : 'berry'} size={128}>
          <Text style={styles.scoreValue} maxFontSizeMultiplier={1}>
            {score.score}
          </Text>
        </JellyTank>
        <View style={styles.scoreText}>
          <Text style={styles.tileLabel}>{`Habit score, last ${score.charges} charge${score.charges === 1 ? '' : 's'}`}</Text>
          <Text style={styles.scoreLabel}>{score.label}</Text>
          <Text style={styles.scoreTip}>{score.tip}</Text>
        </View>
      </View>

      <View style={styles.tiles}>
        <Tile label="Charges" value={String(stats.charges)} />
        <Tile label="Targets hit" value={String(stats.targetHits)} />
        <Tile label="Average gain" value={`+${stats.avgGain}%`} />
        <Tile label="Average time" value={formatDuration(stats.avgDurationMs)} />
      </View>

      <View style={styles.actions}>
        <JellyButton small label="Export CSV" onPress={onExport} style={styles.action} />
        <JellyButton small quiet label="Clear" onPress={onClear} style={styles.action} />
      </View>

      {sessions.map((item) => (
        <SessionRow key={item.startedAt} item={item} fahrenheit={settings.fahrenheit} />
      ))}
    </View>
  );
}

/** `info` is the live battery diagnostics (null when unavailable). */
export default function InsightsModal({ visible, info, onClose }) {
  const [tab, setTab] = useState('live');
  const [data, setData] = useState({ sessions: [], samples: [], loadedAt: 0 });

  const load = useCallback(async () => {
    const [sessions, samples] = await Promise.all([getHistory(), getSamples()]);
    setData({ sessions, samples, loadedAt: Date.now() });
  }, []);

  const changeTab = (next) => {
    setTab(next);
    load();
  };

  return (
    <JellySheet visible={visible} title="Insights" onClose={onClose} onShow={load}>
      <View style={styles.tabBar}>
        <JellySegments accessibilityLabel="Insights view" options={TABS} value={tab} onChange={changeTab} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {tab === 'live' && <LiveTab info={info} />}
        {tab === 'charts' && <ChartsTab samples={data.samples} loadedAt={data.loadedAt} />}
        {tab === 'log' && <LogTab sessions={data.sessions} onCleared={load} />}
      </ScrollView>
    </JellySheet>
  );
}

const box = { ...glassSurface, borderRadius: radius.md };

const styles = StyleSheet.create({
  tabBar: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: SHEET_BOTTOM },
  stack: { gap: spacing.md },
  empty: { ...type.body, color: colors.textDim, textAlign: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyLog: { alignItems: 'center', paddingTop: spacing.xxl },
  hint: { ...type.small, color: colors.textMuted, flexShrink: 1 },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { ...box, flexGrow: 1, flexBasis: '46%', paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: 2 },
  tileLabel: { ...type.label, color: colors.textMuted },
  tileValue: { ...type.title },

  healthBox: { paddingVertical: spacing.lg, gap: spacing.sm },
  healthHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  healthValue: { ...type.display, color: colors.good },
  healthNote: { ...type.small, color: colors.text, flex: 1 },

  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  legendSwatch: { width: 18, height: 18, borderRadius: 6, backgroundColor: 'rgba(127, 240, 146, 0.35)' },

  score: { ...glassSurface, borderRadius: radius.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  scoreText: { flex: 1, gap: 2 },
  scoreValue: { ...type.display, color: colors.text, textShadowColor: 'rgba(30, 0, 60, 0.55)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8 },
  scoreLabel: { ...type.title, color: colors.text },
  scoreTip: { ...type.small, color: colors.textDim },

  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
  session: { ...box, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.xs },
  sessionLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { ...type.small, color: colors.textDim },
  range: { ...type.heading, color: colors.text },
  badge: { ...jellySurface('lime', { glow: false }), flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 2 },
  badgeText: { ...type.label, color: jellies.lime.ink },
});
