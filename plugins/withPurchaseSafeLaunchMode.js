/**
 * Sets MainActivity to launchMode="singleTop" (Expo's template uses
 * "singleTask").
 *
 * With singleTask, leaving the app during a Google Play purchase, e.g. to
 * approve it in a banking app, can cancel the purchase on return. RevenueCat
 * requires "standard" or "singleTop":
 * https://www.revenuecat.com/docs/getting-started/installation/reactnative
 * singleTop keeps notification taps opening the existing screen.
 */
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = function withPurchaseSafeLaunchMode(config) {
  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity.$['android:launchMode'] = 'singleTop';
    return cfg;
  });
};
