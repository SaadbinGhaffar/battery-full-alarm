/**
 * Battery history, kept on the device only:
 *
 *  - Sessions: each charge from plug-in to unplug (levels, duration, peak
 *    temperature, time left plugged in after the target).
 *  - Samples: level + temperature over the last 48 hours, for the charts.
 *
 * Fed by services/chargeAlert with every reading, so it keeps logging with the
 * app closed while the background alarm runs. Readings are processed one at a
 * time through a queue, since several readers can report at the same moment.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const OPEN_KEY = '@charged/history/open';
const LIST_KEY = '@charged/history/list';
const SAMPLES_KEY = '@charged/history/samples';

const MAX_SESSIONS = 200;
/** Ignore blips: only treat a charge as a session once it lasts this long. */
const MIN_SESSION_MS = 60 * 1000;

export const SAMPLE_WINDOW_MS = 48 * 60 * 60 * 1000;
const SAMPLE_EVERY_MS = 10 * 60 * 1000; // at least, even if the level is unchanged
const SAMPLE_MIN_GAP_MS = 60 * 1000; // at most one a minute, unless (un)plugged

async function read(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  const done =
    value == null ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, JSON.stringify(value));
  return done.catch(() => {});
}

// The charge in progress and the newest sample, cached after the first read.
let open; // undefined = not loaded yet, null = not charging
let lastSample;
let queue = Promise.resolve();

async function updateSession({ percent, plugged, reachedTarget, temperature }, now) {
  if (open === undefined) open = await read(OPEN_KEY, null);

  if (plugged) {
    const next = open
      ? { ...open }
      : { startedAt: now, startPercent: percent, peakPercent: percent, reachedTarget: false };
    next.peakPercent = Math.max(next.peakPercent, percent);
    if (reachedTarget && !next.reachedTarget) {
      next.reachedTarget = true;
      next.targetAt = now;
    }
    if (temperature != null) next.maxTemp = Math.max(next.maxTemp ?? temperature, temperature);
    if (JSON.stringify(next) === JSON.stringify(open)) return;
    open = next;
    await write(OPEN_KEY, open);
    return;
  }

  if (!open) return;
  const session = open;
  open = null;
  await write(OPEN_KEY, null);
  if (now - session.startedAt < MIN_SESSION_MS) return;
  const list = await read(LIST_KEY, []);
  list.unshift({
    startedAt: session.startedAt,
    endedAt: now,
    durationMs: now - session.startedAt,
    startPercent: session.startPercent,
    endPercent: Math.max(session.peakPercent, percent),
    reachedTarget: session.reachedTarget,
    overMs: session.targetAt ? now - session.targetAt : 0,
    maxTemp: session.maxTemp ?? null,
  });
  await write(LIST_KEY, list.slice(0, MAX_SESSIONS));
}

async function updateSamples({ percent, plugged, temperature }, now) {
  if (lastSample === undefined) lastSample = (await read(SAMPLES_KEY, [])).at(-1) ?? null;

  if (lastSample) {
    const age = now - lastSample.t;
    const plugChanged = lastSample.c !== (plugged ? 1 : 0);
    const levelChanged = lastSample.p !== percent;
    const due = plugChanged || (levelChanged && age >= SAMPLE_MIN_GAP_MS) || age >= SAMPLE_EVERY_MS;
    if (!due && age >= 0) return;
  }

  // Short keys: up to a few hundred of these are stored as one JSON string.
  const sample = { t: now, p: percent, c: plugged ? 1 : 0 };
  if (temperature != null) sample.k = temperature;
  lastSample = sample;
  const samples = await read(SAMPLES_KEY, []);
  samples.push(sample);
  await write(
    SAMPLES_KEY,
    samples.filter((s) => s.t >= now - SAMPLE_WINDOW_MS && s.t <= now)
  );
}

/** Log one reading. Best-effort: never throws. */
export function recordReading(reading) {
  const now = Date.now();
  queue = queue
    .then(() => updateSession(reading, now))
    .then(() => updateSamples(reading, now))
    .catch(() => {});
  return queue;
}

/** All logged sessions, most recent first. */
export function getHistory() {
  return read(LIST_KEY, []);
}

/** Samples from the last 48 hours, oldest first: { t, p: %, c: plugged, k?: °C }. */
export function getSamples() {
  return read(SAMPLES_KEY, []);
}

/** Wipe all logged sessions and samples. */
export function clearHistory() {
  queue = queue.then(async () => {
    lastSample = null;
    await write(LIST_KEY, null);
    await write(SAMPLES_KEY, null);
  });
  return queue;
}
