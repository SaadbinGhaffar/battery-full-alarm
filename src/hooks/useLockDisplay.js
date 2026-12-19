/** The "show on lock screen" switch, with the Android permission it needs. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { canShowLockDisplay, hasNativeAlarm, openOverlaySettings } from '../services/nativeAlarm';
import { useSettings } from './useSettings';

/** { available, on, toggle }. `on` means it's switched on and allowed. */
export function useLockDisplay() {
  const { settings, update } = useSettings();
  const [allowed, setAllowed] = useState(canShowLockDisplay);
  const asked = useRef(false); // sent to Android's settings, waiting for the answer

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      const ok = canShowLockDisplay();
      setAllowed(ok);
      if (asked.current && ok) update({ lockDisplay: true });
      asked.current = false;
    });
    return () => sub.remove();
  }, [update]);

  const toggle = useCallback(
    (next) => {
      if (!next || canShowLockDisplay()) {
        update({ lockDisplay: next });
        return;
      }
      Alert.alert(
        'One permission needed',
        'Android only lets an app open over the lock screen with "Display over other apps". Charged uses it for nothing else.\n\nOn the next screen, find Charged and switch it on.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'Open settings',
            onPress: () => {
              asked.current = openOverlaySettings();
            },
          },
        ]
      );
    },
    [update]
  );

  return { available: hasNativeAlarm, on: settings.lockDisplay && allowed, toggle };
}
