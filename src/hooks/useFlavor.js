import { flavors } from '../theme';
import { useSettings } from './useSettings';

/** The chosen color flavor: { label, jelly, sky }. */
export function useFlavor() {
  const { settings } = useSettings();
  return flavors[settings.scene] ?? flavors.sunset;
}
