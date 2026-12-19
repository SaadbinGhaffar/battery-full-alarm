/**
 * Touch feedback you can feel. On Android it uses the system's own haptics, so
 * it follows the phone's "touch feedback" setting and needs no permission.
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const android = Platform.OS === 'android';
const play = (type, fallback) => {
  (android ? Haptics.performAndroidHapticsAsync(type) : fallback()).catch(() => {});
};

/** A finger sinking into the big jelly. */
export const hapticPoke = () =>
  play(Haptics.AndroidHaptics.Virtual_Key, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));

/** A button pressed. */
export const hapticTap = () =>
  play(Haptics.AndroidHaptics.Keyboard_Tap, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

/** Something switched on, off, or to another choice. */
export const hapticToggle = () => play(Haptics.AndroidHaptics.Segment_Tick, Haptics.selectionAsync);
