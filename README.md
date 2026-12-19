# ⚡ Charged — Battery Full Alarm

A polished React Native (Expo) app that **sounds an alarm and notifies you the moment
your phone finishes charging**, so you can unplug it and keep your battery healthy.

- 🔋 Real‑time battery monitoring shown as a wobbling tank of jelly
- 🔔 Looping alarm sound + vibration + system notification when the target is hit
- 🎯 Configurable charge target: any level from **50% to 100%** (lower targets extend battery lifespan)
- 🪫 **Low-battery**, 🌡️ **overheat** and 🚨 **anti-theft** (PIN-protected siren) alarms
- 📈 **Insights**: live temperature, power, voltage and health, 48 h charts, charge log with a habit
  score, CSV export
- 🎵 6 alarm tones, volume, gentle fade-in, quiet hours, and 4 color flavors
- 🍮 **Jelly UI** where everything squishes and wobbles (see below)
- ⏰ A **real alarm** on Android: rings on the alarm volume (even in silent mode) with the app
  closed or the screen off, via a foreground-service monitor + a native alarm player

---

## The engineering prompt behind this build

> *You asked me to research the problem, write a strong prompt, then build from it.
> This is the prompt I authored and then executed:*

> **Build a production‑quality React Native app (Expo, latest SDK) called "Charged" that
> alerts the user when their phone reaches a target charge level while plugged in.**
>
> **Core behavior**
> - Detect, in real time, when the device is *plugged in* **and** the battery has reached a
>   user‑chosen target (default 100%). Use `expo-battery`'s `BatteryState` (`CHARGING`,
>   `FULL`, `NOT_CHARGING`, `UNPLUGGED`) plus level listeners — don't poll in a tight loop.
> - When the target is reached, trigger a **looping alarm sound** (`expo-audio`), **vibration**
>   (`Vibration` API), and a **system notification** (`expo-notifications`) with a custom sound.
> - Fire **exactly once per charging session**; re‑arm automatically when unplugged or the
>   level drops below target (hysteresis). Never spam the user.
> - Provide a **background safety net** (`expo-background-task`) so the user is alerted even
>   when the app is backgrounded, and be honest in the UI that background timing is best‑effort.
>
> **Settings (persisted with AsyncStorage)**
> - Charge target (80/90/100), master monitoring switch, alarm sound on/off, vibration on/off,
>   notification on/off, keep‑screen‑on while charging.
>
> **UI / UX (no compromises)**
> - Orange theme on a warm near‑black background. One central **animated SVG ring** showing
>   charge %, pulsing while charging, turning green when the target is reached.
> - Status pill, stat tiles, a bottom‑sheet settings modal, and a celebratory **full‑screen
>   "Fully charged" takeover** with a single large "Stop alarm" button.
> - A "Test alert" button so users can confirm the alarm works without draining/charging.
>
> **Engineering quality**
> - Clean architecture: `theme/`, `constants`, `services/`, `hooks/`, `providers/`,
>   `components/`, `screens/`. One source of truth for design tokens. No dead code, no hacks.
> - Everything must pass `expo-doctor` and bundle without errors. Generate a real alarm tone
>   and a branded orange app icon rather than leaving placeholders.

---

## Jelly design

Glossy candy jelly on a deep berry night. Everything squashes, stretches and wobbles:

- **The tank** (`JellyTank`): a soft body, not a picture. `tankPhysics.js` rings its outline like a real
  blob of gel (four damped waves around the rim), and `tankShader.js` draws it in one GPU pass: light is
  absorbed by thickness, gathers at the far side and bends at the edge. Poke it, hold it, tilt or shake
  the phone. Built with React Native Skia and Reanimated; runs entirely on the UI thread.
- **Motion** (`motion.js`): one small set of springs, where width and height wobble at different speeds.
  `useSquish` (press), `useWobble` (value changed), `usePop` (entrance).
- **Touch** (`haptics.js`): a light tick you can feel, following the phone's own touch-feedback setting.
- **Fast**: no blurred `boxShadow` near anything that moves. Android redraws the blur every frame (57 ms
  a frame, against 10 ms without), so surfaces are gradients plus `elevation`.
- **Controls** (`Jelly.js`, `controls.js`, `JellySheet.js`): squishy buttons, switches whose knob
  stretches as it travels, pickers with a gooey marker, sheets that bounce up.
- **Flavors**: Mango, Berry, Blueberry and Lime recolor the whole app (Settings → Flavor).
- **Type**: *Fredoka*, loaded via `expo-font` while the splash screen holds.
- **Accessible**: holds still with the OS *Reduce Motion* setting, labels controls for screen readers,
  and uses dark ink on bright jelly for contrast.

The parts live in `src/components/jelly/` and read from one token file, `src/theme/index.js`.

**App icon**: the jelly tank with a bolt. `python scripts/make_icons.py` draws every size from one SVG:
launcher, Android adaptive layers (plus a monochrome one for themed icons), splash, status bar,
favicon and the Play Store icon.

## Paid access (RevenueCat)

Charged is a **paid app with a 3-day free trial and no ads**. Everything is unlocked during the trial;
afterwards the paywall replaces the app and background monitoring stops until there's a plan. All
billing code lives in `src/premium/`.

| File | Job |
| --- | --- |
| `premiumConfig.js` | **The one file to edit**: RevenueCat key, product ids, trial length, links |
| `accessState.js` | The rule "active plan or unfinished trial", shared by the UI and background readers |
| `purchases.js` | Guarded wrapper around `react-native-purchases` |
| `PremiumProvider.js` | React view: trial countdown, plans, buy, restore |

**How the trial works.** It starts on the first launch and needs no card. The app runs it itself
so users can start without a Google Play sign-up. RevenueCat is configured with a
one-way hash of the app-scoped Android ID, so a reinstall finds the same customer: the plan comes back
by itself, and the trial doesn't restart (the earlier of the local start and RevenueCat's "first seen"
date counts). Notifications go out one day before the end and at the end.

> ⚠️ **The RevenueCat key is set, so a release build locks after the trial.** Don't publish before the
> three products are active in Play Console, or users would have no way to pay. Development builds use
> RevenueCat's Test Store (pretend purchases), and *Settings → Developer* can end or restart the trial.

Default prices (set the real ones in Play Console): **$2.99/month · $9.99/year · $19.99 lifetime**.

### Store setup

1. **Play Console → Monetize**: create subscriptions `charged_pro_monthly` (base plan id `monthly`) and
   `charged_pro_annual` (base plan id `yearly`), each auto-renewing and **no** free-trial offer,
   and the one-time product `charged_pro_lifetime`. A build that contains the billing library must be
   uploaded (internal testing is enough) before products can be created.
2. **RevenueCat → Apps → Charged (Play Store)**: upload the Play service-account JSON.
3. Done in RevenueCat on 2026-12-19: the Play Store app, the three products, the entitlement **`pro`**,
   and the default offering with `$rc_monthly`, `$rc_annual` and `$rc_lifetime`. Keep the project's restore behavior on
   **"Transfer to new App User ID"**, so a plan can move to a new phone.
4. Test a purchase with a **license tester** account from the internal-testing track.

## How it works

| Concern | Implementation |
| --- | --- |
| **Battery state** | `src/hooks/useBatteryMonitor.js` subscribes to `expo-battery` level + state listeners and re‑checks on app foreground. |
| **When to ring** | `src/services/chargeAlert.js` is the single decision point. Every reader (open app, foreground service, background task) feeds readings in; each alarm (full, low, overheat, anti-theft) rings once per session and re‑arms with hysteresis. |
| **Diagnostics** | `BatteryInfo.kt` in `modules/charged-alarm` reads temperature, voltage, current, cycles and charge counter; `src/services/nativeAlarm.js` is the safe JS side. Phones that don't report a value show N/A. |
| **History** | `src/services/history.js` logs every reading on the device (also in the background); `src/services/insights.js` derives the habit score, health and CSV. |
| **Alarm** | `src/services/alarm.js`. On Android it drives the local native module `modules/charged-alarm` (MediaPlayer on the **ALARM** stream with a wake lock, alarm‑usage vibration, 10‑min safety stop). Elsewhere it falls back to `expo-audio` + `Vibration`. `AlarmProvider` mirrors its state for the UI. |
| **Notifications** | `src/services/notifications.js`: channel setup, a **Stop alarm** action button, and the alert. On Android the alert channel is silent because the native alarm does the ringing. |
| **Background (fallback)** | `src/services/backgroundTask.js` registers an `expo-background-task` that checks the battery when the OS wakes the app (~15 min). Used on iOS and when the background alarm is off. |
| **Charging displays** | `src/displays/` holds six full-screen designs (`designs.js`), their GPU scenes (`shaders.js`), the gallery to pick one, and the lock-screen version. |
| **Lock-screen display (Android)** | `LockDisplay.kt` + `ChargingDisplayActivity.kt` open the chosen design over the lock screen while charging. Needs "Display over other apps", granted by the user, and the foreground service to keep the process alive. Closed with the power button, it stays away until the next unlock or plug-in. |
| **Background alarm (Android)** | `src/services/foregroundService.js` + `plugins/withBatteryForegroundService.js` run a `react-native-background-actions` foreground service that listens for battery broadcasts (plus a 15s poll) so the alarm rings the instant the target is hit, even with the app closed. On by default. |
| **Settings** | `src/hooks/useSettings.js` persists preferences in AsyncStorage via React context. |
| **UI** | Jelly parts in `src/components/jelly/` (`JellyTank`, `JellyScene`, `Jelly`, `controls`, `JellySheet`, `motion`) composed by the screens, themed from `src/theme/index.js`. |

The default tone (`assets/alarm.wav`) and all app icons were generated for this project. The other
tones come from `python scripts/make_tones.py`, the icons from `python scripts/make_icons.py`.

---

## Running the app

Install dependencies (already done if you received the project with `node_modules`):

```bash
npm install
```

### Full experience — development build (recommended)

The custom notification sound and the background task are **native features**, so they need a
development build (not Expo Go):

```bash
# Android (needs Android Studio / SDK, or a connected device)
npx expo run:android

# iOS (needs macOS + Xcode; background task only runs on a physical device)
npx expo run:ios
```

Or build in the cloud with EAS: `npx eas build --profile development --platform android`.

### Quick preview — Expo Go

```bash
npx expo start
```

Then scan the QR code with the Expo Go app. In Expo Go you still get the **live battery
gauge, the in‑app alarm, vibration, and local notifications** (with the default system sound).
The **custom alarm sound in notifications** and the **background task** require a dev build.

> 💡 Use the **"Test alarm"** button on the home screen to hear the alarm and see the
> full‑screen "charged" state at any charge level.

---

## Why a charge *target* (not just 100%)?

Keeping a lithium‑ion battery pinned at 100% accelerates wear. Charging to **80–90%** and
unplugging noticeably extends battery lifespan, which is why the target is front‑and‑center
in Settings. Default is 100% so it behaves as requested out of the box.

## Background reliability — two strategies

Mobile operating systems intentionally restrict background work to save power. Charged handles
this with two layers:

1. **Best-effort net (all platforms, always on).** `expo-background-task` lets the OS wake the
   app periodically (Android ≈ every 15 min minimum; iOS at its discretion). Zero battery cost,
   but a background alert can arrive a little after the exact moment.
2. **Background alarm (Android, on by default).** **Settings → Background → "Background
   alarm"** runs a **foreground service** that reacts to battery broadcasts (plus a 15-second
   poll) and rings the native alarm the instant you hit the target, even with the app closed or
   the screen off. It shows an ongoing "Charged is watching your battery" notification (Android
   requires this for foreground services). All readers go through `chargeAlert.js`, so you never
   get a double alarm.

> **iOS note:** iOS has no equivalent to a long-running foreground service, so the background alarm
> is Android-only. iOS relies on strategy #1.

### How the background alarm is wired (native)

- `react-native-background-actions@4` provides the Android foreground service.
- `plugins/withBatteryForegroundService.js` is a custom Expo config plugin that sets the
  service's `android:foregroundServiceType="specialUse"` (required on Android 14+) via the
  manifest merger (`tools:replace`) and adds the `FOREGROUND_SERVICE_SPECIAL_USE` permission.
- The runtime passes `foregroundServiceType: ['specialUse']` to match the manifest.
- `modules/charged-alarm` is a local Expo module (autolinked from `modules/`) whose Kotlin
  `AlarmPlayer` plays `res/raw/alarm.wav` (copied there by the expo-notifications plugin) on the
  alarm stream. `expo-audio`'s background playback service is disabled, so the app declares no
  `mediaPlayback` foreground service.

> `react-native-background-actions` is listed as "untested on the New Architecture" in the React
> Native Directory. It's a simple legacy bridge module and runs fine through RN 0.88's New Arch
> interop layer; the `expo-doctor` check for it is intentionally excluded in `package.json`. This
> feature **requires a development build** (it is a native module and won't work in Expo Go).

---

## Project structure

```
Battery_Charger_Notification/
├── App.js                         # Providers + root screen
├── app.json                       # Expo config (plugins, icons, permissions)
├── plugins/                       # Config plugins: foreground service, optional hardware, launch mode
├── modules/charged-alarm/         # Native Android alarm player, tones, battery diagnostics
├── assets/                        # Generated icons, splash, alarm.wav
└── src/
    ├── constants.js               # Keys, defaults, thresholds, FGS config
    ├── theme/index.js             # Jelly tokens: materials, flavors, type
    ├── hooks/
    │   ├── useSettings.js         # Persisted settings (context)
    │   ├── useBatteryMonitor.js   # Real-time detection core
    │   ├── useReducedMotion.js    # OS "reduce motion" setting
    │   ├── useFlavor.js           # Chosen color flavor
    │   ├── useBatteryInfo.js      # Live temperature, power, voltage
    │   └── useChargeEstimate.js   # Charging speed + time to target
    ├── premium/                   # Trial, plans, RevenueCat
    ├── providers/AlarmProvider.js # Alarm state for the UI
    ├── services/
    │   ├── alarm.js                # The alarm (native on Android, expo-audio fallback)
    │   ├── chargeAlert.js          # When to ring: once per session, unplug stops
    │   ├── settingsStore.js        # Settings outside React + migrations
    │   ├── notifications.js        # Permissions, channels, STOP action, alert
    │   ├── backgroundTask.js       # Best-effort background net
    │   └── foregroundService.js    # Android background alarm monitor
    ├── components/
    │   ├── jelly/                  # Tank, backdrop, buttons, controls, sheet, icons, motion
    │   ├── Onboarding.js           # First-run intro + trial terms
    │   ├── Paywall.js              # Plan picker (full screen or modal)
    │   ├── InsightsModal.js        # Live / charts / log
    │   ├── SettingsModal.js        # Settings sheet
    │   └── AlarmOverlay.js         # Alarm takeover
    ├── displays/                  # Charging displays: designs, shaders, gallery, lock screen
    └── screens/HomeScreen.js       # Main UI
```

Built with Expo SDK 58 · React Native 0.88 · React 19.
