import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { is24Hour } from '../services/nativeAlarm';

function read() {
  const now = new Date();
  const h = now.getHours();
  return {
    hour: is24Hour() ? String(h).padStart(2, '0') : String(h % 12 || 12),
    minute: String(now.getMinutes()).padStart(2, '0'),
    date: now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
  };
}

/** { hour, minute, date } in the phone's format, updated on the minute. */
export function useClock() {
  const [clock, setClock] = useState(read);
  useEffect(() => {
    let timer;
    const tick = () => {
      clearTimeout(timer);
      setClock(read());
      timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 30);
    };
    timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 30);
    const sub = AppState.addEventListener('change', (next) => next === 'active' && tick());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return clock;
}
