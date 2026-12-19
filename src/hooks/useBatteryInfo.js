/**
 * Live battery diagnostics (temperature, voltage, current…) while the app is in
 * the foreground. Null where the native module isn't available.
 */
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { readBatteryInfo } from '../services/nativeAlarm';

const POLL_MS = 4000;

export function useBatteryInfo({ onInfo } = {}) {
  const [info, setInfo] = useState(readBatteryInfo);
  const onInfoRef = useRef(onInfo);

  useEffect(() => {
    onInfoRef.current = onInfo;
  }, [onInfo]);

  useEffect(() => {
    let timer = null;
    const read = () => {
      const next = readBatteryInfo();
      setInfo(next);
      if (next) onInfoRef.current?.(next);
    };
    const start = () => {
      clearInterval(timer);
      timer = setInterval(read, POLL_MS);
    };
    start();
    const sub = AppState.addEventListener('change', (next) => {
      clearInterval(timer);
      if (next === 'active') {
        read();
        start();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  return info;
}
