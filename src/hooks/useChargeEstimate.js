/**
 * Charging speed and time until the target, measured from live readings. Until
 * there's enough to measure, falls back to Android's own estimate (which is
 * always for 100%).
 */
import { useCallback, useRef, useState } from 'react';

import { formatMinutes } from '../utils/format';

const MIN_ELAPSED_MS = 45 * 1000;

export function useChargeEstimate(threshold) {
  const start = useRef(null); // first reading of this charge: { t, percent }
  const [measured, setMeasured] = useState(null); // { minutes, perHour }

  const track = useCallback(
    ({ percent, charging }) => {
      if (percent == null || !charging || percent >= threshold) {
        start.current = null;
        setMeasured(null);
        return;
      }
      const now = Date.now();
      if (!start.current || percent < start.current.percent) start.current = { t: now, percent };
      const gained = percent - start.current.percent;
      const elapsed = now - start.current.t;
      if (gained < 1 || elapsed < MIN_ELAPSED_MS) return;
      const perMinute = gained / (elapsed / 60000);
      setMeasured({
        minutes: Math.round((threshold - percent) / perMinute),
        perHour: Math.round(perMinute * 60),
      });
    },
    [threshold]
  );

  return { measured, track };
}

/** "Full in about 1h 5m · +42%/h", or null when there's nothing to say. */
export function describeEstimate({ measured, systemMinutes, threshold }) {
  const minutes = measured?.minutes ?? (threshold >= 100 ? systemMinutes : null);
  if (minutes == null) return null;
  const goal = threshold >= 100 ? 'Full' : `${threshold}%`;
  const time = minutes < 1 ? 'any moment' : `in about ${formatMinutes(minutes)}`;
  return `${goal} ${time}${measured ? ` · +${measured.perHour}%/h` : ''}`;
}
