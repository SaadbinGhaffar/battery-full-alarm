import { isTargetReached } from '../services/chargeAlert';
import { states } from '../theme';

const LOW_BATTERY = 20; // %

/**
 * What the battery is doing, in words and color. The first argument comes from
 * useBatteryMonitor; `flavorJelly` is the color while all is normal.
 */
export function describeBattery({ percent, batteryState, pluggedIn, charging, notCharging, known }, threshold, flavorJelly) {
  const targetReached = percent != null && pluggedIn && isTargetReached(percent, batteryState, threshold);
  const low = !pluggedIn && percent != null && percent <= LOW_BATTERY;
  const jelly = targetReached ? states.good : low ? states.bad : flavorJelly;

  let status = 'Checking…';
  if (targetReached) status = 'Target reached. Unplug me!';
  else if (charging) status = 'Charging';
  else if (notCharging) status = 'Plugged in, charging paused';
  else if (low) status = 'Running low';
  else if (known) status = 'On battery';
  return { targetReached, jelly, status };
}
