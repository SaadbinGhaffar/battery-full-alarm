/**
 * Marks hardware features the app can live without as optional
 * (<uses-feature android:required="false">), so Google Play doesn't hide the
 * app from devices that lack them.
 *
 * Android infers these "required" features when the manifest doesn't declare
 * them (developer.android.com/guide/topics/manifest/uses-feature-element):
 * - android.hardware.screen.portrait: from the portrait lock (app.json
 *   "orientation": "portrait"). Tablets, desktops and XR may not report it,
 *   and Android 16 ignores the lock on large screens anyway.
 * - android.hardware.wifi: from ACCESS_WIFI_STATE, which the Google Mobile Ads
 *   SDK adds (Charged has no Wi-Fi permission today; harmless, future-proof).
 * Same fix as Pack Check (Play blocked its release 6 for both, 2026-11-19).
 *
 * Charged needs no special hardware: it only reads the battery.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const OPTIONAL_FEATURES = ['android.hardware.screen.portrait', 'android.hardware.wifi'];

/** Adds or updates <uses-feature android:required="false"> for each feature. Pure; exported for tests. */
function markFeaturesOptional(manifest, features = OPTIONAL_FEATURES) {
  const list = manifest['uses-feature'] ?? [];
  for (const name of features) {
    const existing = list.find((f) => f.$?.['android:name'] === name);
    if (existing) existing.$['android:required'] = 'false';
    else list.push({ $: { 'android:name': name, 'android:required': 'false' } });
  }
  manifest['uses-feature'] = list;
  return manifest;
}

module.exports = function withOptionalHardwareFeatures(config) {
  return withAndroidManifest(config, (cfg) => {
    markFeaturesOptional(cfg.modResults.manifest);
    return cfg;
  });
};
module.exports.markFeaturesOptional = markFeaturesOptional;
module.exports.OPTIONAL_FEATURES = OPTIONAL_FEATURES;
