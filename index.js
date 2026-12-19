import { AppRegistry } from 'react-native';
import { registerRootComponent } from 'expo';

import App from './App';
import LockScreenDisplay from './src/displays/LockScreenDisplay';

// Registers App as "main", the app itself.
registerRootComponent(App);

// Opened over the lock screen by ChargingDisplayActivity (modules/charged-alarm).
AppRegistry.registerComponent('ChargedDisplay', () => LockScreenDisplay);
