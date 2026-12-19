/**
 * Derived numbers for the insights screen. Pure functions over the history log.
 */
import { formatDateTime } from '../utils/format';

const SCORE_SESSIONS = 14;
const HIGH_LEVEL = 90;
const LOW_LEVEL = 20;
const HOT_C = 40;
const LONG_OVER_MS = 30 * 60 * 1000;

/** What each habit costs, per charge, out of 100. */
const HABITS = [
  {
    cost: 25,
    hit: (s) => s.endPercent > HIGH_LEVEL,
    tip: `Unplug by ${HIGH_LEVEL}%: the last 10% ages the battery most.`,
  },
  {
    cost: 20,
    hit: (s) => s.startPercent < LOW_LEVEL,
    tip: `Plug in before the battery drops under ${LOW_LEVEL}%.`,
  },
  {
    cost: 25,
    hit: (s) => (s.overMs ?? 0) > LONG_OVER_MS,
    tip: 'Unplug when the alarm rings, not hours later.',
  },
  {
    cost: 30,
    hit: (s) => (s.maxTemp ?? 0) >= HOT_C,
    tip: 'Charge somewhere cooler: your battery got hot.',
  },
];

function scoreLabel(score) {
  if (score >= 85) return 'Excellent';
  if (score >= 65) return 'Good';
  if (score >= 45) return 'Fair';
  return 'Needs work';
}

/**
 * Charging-habit score (0–100) over the most recent charges, plus the tip for
 * the habit that costs the most. Null until there's a charge to score.
 */
export function habitScore(sessions) {
  const recent = sessions.slice(0, SCORE_SESSIONS);
  if (recent.length === 0) return null;
  const costs = HABITS.map((h) => ({ tip: h.tip, total: h.cost * recent.filter(h.hit).length }));
  const lost = costs.reduce((sum, h) => sum + h.total, 0) / recent.length;
  const worst = costs.reduce((a, b) => (b.total > a.total ? b : a));
  const score = Math.round(100 - lost);
  return {
    score,
    charges: recent.length,
    label: scoreLabel(score),
    tip: worst.total > 0 ? worst.tip : 'Great habits. Keep it up!',
  };
}

const average = (list, pick) => list.reduce((sum, item) => sum + pick(item), 0) / list.length;

/** Headline stats across all logged charges, or null without any. */
export function summarize(sessions) {
  if (sessions.length === 0) return null;
  return {
    charges: sessions.length,
    avgGain: Math.round(average(sessions, (s) => Math.max(0, s.endPercent - s.startPercent))),
    avgDurationMs: average(sessions, (s) => s.durationMs),
    targetHits: sessions.filter((s) => s.reachedTarget).length,
  };
}

/** Battery health: what it holds today vs. when new, in %. Null if unknown. */
export function healthPercent(capacityMah, designCapacity) {
  if (!capacityMah || !designCapacity) return null;
  return Math.min(100, Math.round((capacityMah / designCapacity) * 100));
}

/** Contiguous [start, end] times the phone was plugged in. */
export function chargingSpans(samples) {
  const spans = [];
  samples.forEach((s, i) => {
    if (!s.c) return;
    const end = samples[i + 1]?.t ?? s.t;
    const last = spans.at(-1);
    if (last && last[1] === s.t) last[1] = end;
    else spans.push([s.t, end]);
  });
  return spans.filter(([from, to]) => to > from);
}

const CSV_HEADER = [
  'Plugged in',
  'Unplugged',
  'Minutes',
  'Start %',
  'End %',
  'Target reached',
  'Minutes plugged in after target',
  'Max temperature (C)',
];

/** Sessions as CSV, for export. */
export function sessionsToCsv(sessions) {
  const quote = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = sessions.map((s) => [
    formatDateTime(s.startedAt),
    formatDateTime(s.endedAt),
    Math.round(s.durationMs / 60000),
    s.startPercent,
    s.endPercent,
    s.reachedTarget ? 'yes' : 'no',
    Math.round((s.overMs ?? 0) / 60000),
    s.maxTemp ?? '',
  ]);
  return [CSV_HEADER, ...rows].map((row) => row.map(quote).join(',')).join('\r\n');
}
