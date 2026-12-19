import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { isLockDisplayShowing } from '../services/nativeAlarm';

const read = () => AppState.currentState === 'active' && !isLockDisplayShowing();

/**
 * Is the app itself on screen? AppState alone also says "active" while only the
 * lock-screen display is open, and a dialog opened then would land on top of it.
 */
export function useAppInFront() {
  const [inFront, setInFront] = useState(read);
  useEffect(() => {
    const sub = AppState.addEventListener('change', () => setInFront(read()));
    return () => sub.remove();
  }, []);
  return inFront;
}
