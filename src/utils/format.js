/** Small display formatters shared by the UI and notifications. */

export function formatTemp(celsius, fahrenheit = false, digits = 1) {
  if (celsius == null) return '--';
  const value = fahrenheit ? (celsius * 9) / 5 + 32 : celsius;
  return `${value.toFixed(digits)}°${fahrenheit ? 'F' : 'C'}`;
}

/** 95 -> "1h 35m" */
export function formatMinutes(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatDuration(ms) {
  return formatMinutes(ms / 60000);
}

/** Time left in a trial: "1d 23h", "5h 12m", "8m". Rounds up, so never "0m". */
export function formatCountdown(ms) {
  const total = Math.max(1, Math.ceil(ms / 60000));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  if (d) return h ? `${d}d ${h}h` : `${d}d`;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

export function formatDateTime(ts) {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatClock(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** 7 -> "07:00" */
export function formatHour(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}
