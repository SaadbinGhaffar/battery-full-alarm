// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // expo-notifications re-exports its Android enums (AndroidImportance,
    // AndroidNotificationVisibility) with `export *` from a types file, which
    // eslint-plugin-import can't follow. They exist at runtime; checked against
    // node_modules/expo-notifications/build/NotificationChannelManager.types.js.
    files: ['src/services/notifications.js', 'src/services/reminder.js'],
    rules: { 'import/namespace': 'off' },
  },
]);
