# Google Play Submission Checklist — Charged

Everything needed to publish `com.fathomstack.charged`. Work top to bottom. Items marked
**[you]** can only be done by you in the Play Console / AdMob; the rest is already prepared in
this repo.

---

## Release log

### Next release (2026-11-20, versionCode 11)
- **R8 on** (Play flagged "DEX code optimization — Obfuscation 0%"):
  `expo-build-properties` minify + resource shrinking, plus the keep rule
  `-keep class * extends androidx.room.RoomDatabase { <init>(); }`. That rule
  fixes the 2026-11-07 launch crash (R8 removed WorkManager's
  `WorkDatabase_Impl` constructor), which was why R8 had been turned off.
- **Portrait screen optional** (`plugins/withOptionalHardwareFeatures.js`), so
  Play doesn't block review with "Required hardware feature declarations are
  restricting your app's availability".
- Lint clean again (React refs read during render; one false positive scoped off).
- **EAS account moved** to `saadbinghaffar` (saadghaffar is out of free builds
  until 1 December). Signing is unchanged: local `credentials.json` with the
  upload key `AE:37:21:6E…`, the key that signed vc5. app.json carries
  `android.versionCode: 10` once to seed the new project's counter (build = 11);
  remove it after that build.
- **Test before Production**: upload to Internal testing, install from Play, and
  check launch, the battery ring, Test alert, a real charge alarm with the app
  closed and the screen off (the foreground service), stopping it from the
  notification, ads, and the rating prompt. R8 is new to this app.

## 0. Before you start

- **Google Play Developer account** ($25 one-time). **[you]**
- ⚠️ **Closed testing requirement (personal accounts):** If your developer account is a
  *personal* account created recently, Google requires a **closed test with at least 12 testers,
  opted in for 14 continuous days**, before you can apply for production access. Plan for this —
  it's the biggest time cost. *Organization* accounts are exempt. **[you]**
- The signing key is already created and held by EAS (Expo). Google Play App Signing will manage
  the final key; your EAS key becomes the **upload key**.

---

## 1. Files to upload

| What | Where it is |
| --- | --- |
| App bundle (**.aab**) for production | `builds/Charged-1.0.0-vc5-release.aab` |
| Test APK (optional, for sideloading) | `builds/Charged-1.0.0-preview.apk` |
| Icon 512×512 | `store/icon-512.png` |
| Feature graphic 1024×500 | `store/feature-graphic.png` |
| Screenshots ×4 | `store/screenshots/` |
| Listing text | `store/play-store-listing.md` |

---

## 2. Host the privacy policy & app-ads.txt (GitHub Pages) **[you]**

The policy must be a public URL. Enable Pages once:

1. Go to **github.com/SaadbinGhaffar/battery-full-alarm → Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Branch: **main**, folder: **/docs** → **Save**.
4. Wait ~1 minute. Your URLs become:
   - Privacy policy: `https://saadbinghaffar.github.io/battery-full-alarm/privacy.html`
   - Landing/support: `https://saadbinghaffar.github.io/battery-full-alarm/`
   - app-ads.txt: `https://saadbinghaffar.github.io/battery-full-alarm/app-ads.txt`

> **app-ads.txt:** In AdMob, set your app's "developer website" / app-ads.txt URL to the site
> above so Google can crawl it. This protects your ad revenue from spoofing. It can take a day or
> two for AdMob to show "found".

---

## 3. Create the app in Play Console **[you]**

**All apps → Create app**
- App name: `Charged: Battery Full Alarm`
- Default language: English (US)
- App or game: **App**
- Free or paid: **Free**
- Accept the declarations.

---

## 4. Store listing

Paste everything from `store/play-store-listing.md` and upload the graphics from `store/`.

---

## 5. App content / policy forms **[you]**

### 5a. Privacy policy
Paste: `https://saadbinghaffar.github.io/battery-full-alarm/privacy.html`

### 5b. Ads
- "Does your app contain ads?" → **Yes**.

### 5c. Content rating (IARC questionnaire)
- Category: **Utility / Productivity / Other**
- Violence, sexual content, profanity, drugs, gambling → **No** to all
- Does the app share user location? → **No** (we don't; AdMob uses coarse IP only)
- Digital purchases → **No**
- "Does the app contain ads?" → **Yes**
- Expected result: **Everyone / PEGI 3**.

### 5d. Target audience & content
- Target age group: **13+** (do **not** select an under-13 group — that triggers the stricter
  Families policy and is not appropriate for an ad-supported utility).
- "Is your app designed for children?" → **No**.

### 5e. Data safety  → see section 6 below.

### 5f. Government app / Financial features / Health → **No**.

### 5g. Foreground service permissions → see section 7 below. ⚠️ Important.

---

## 6. Data safety form answers **[you]**

**Does your app collect or share any of the required user data types?** → **Yes**
(the AdMob SDK does, even though the app itself keeps battery data on-device).

**Is all collected data encrypted in transit?** → **Yes**
**Do you provide a way for users to request data deletion?** → **Yes** — there's no account; data
is removed on uninstall, and users can reset their advertising ID / change consent in-app and in
device settings. (Point to the privacy policy.)

Declare these data types (all collected by Google AdMob):

| Data type | Collected | Shared | Purpose | Optional? |
| --- | --- | --- | --- | --- |
| Device or other IDs (advertising ID) | Yes | Yes | Advertising/marketing, Analytics, Fraud prevention | Required |
| Location → Approximate location | Yes | Yes | Advertising/marketing | Required |
| App activity → app interactions (ad interactions) | Yes | Yes | Advertising/marketing, Analytics | Required |
| App info & performance → Crash logs & diagnostics | Yes | No | Analytics, App functionality | Required |

> These reflect Google's published AdMob data-disclosure guidance. If Google updates its guidance,
> follow the latest at: support.google.com/admob/answer/11140316 . The app collects **no** names,
> emails, photos, contacts, messages, files, or precise location.

---

## 7. ⚠️ Foreground service declarations (most likely rejection point) **[you]**

From version code 4 the app declares **one** foreground-service type, `specialUse`. The alarm now
plays through a native alarm player, so `FOREGROUND_SERVICE_MEDIA_PLAYBACK` is gone: if Play still
lists it from an older bundle, it disappears once the new bundle replaces the old one.

### 7a. `FOREGROUND_SERVICE_SPECIAL_USE`  — the "Background alarm" feature
- Tasks: tick **Other**.
- Video link: a YouTube (Unlisted) recording. Plug in, set the target 1% above the current level,
  show Settings → BACKGROUND ALARM on, press Home, pull down the shade to show
  "Charged is watching your battery", then wait for the alarm to ring and tap STOP ALARM.
- Description to submit:
> "Charged is a battery-full alarm. While the phone charges, a foreground service with an
> always-visible notification watches the battery level and rings an alarm the moment it reaches
> the user's chosen target (80/90/100%), even with the app closed or the screen off. It must start
> immediately and run continuously: if paused or deferred (WorkManager runs at most every
> 15 minutes), the target would be missed and the phone would keep overcharging. The feature is
> user-facing and can be turned off anytime in Settings."

> **Heads-up:** `specialUse` requires Google review and is sometimes rejected because it's meant
> only for cases that fit no other type. If Google rejects it, the fallback is to remove the
> background alarm and rely on the periodic background check + notifications (no special
> permission, but no ringing while the app is closed). Ask the assistant to "remove the
> foreground-service path".

---

## 8. App signing **[you]**
- Keep **Play App Signing** enabled (default). Upload the `.aab`; Google manages the app signing
  key, and your keystore is the **upload key**.
- The upload key Play expects has SHA-1 `DB:6B:04:92:6C:66:34:01:0D:F5:12:42:8C:D8:99:D5:C3:58:BE:97`.
  Builds sign with it via `"credentialsSource": "local"` in `eas.json`, which reads
  `credentials.json` + `credentials/android/keystore.jks` from the project folder.
- ⚠️ Those two files are **gitignored on purpose** (they contain passwords) and are needed for every
  build. **Back them up** somewhere private (e.g. a password manager or encrypted drive). The same
  key is also stored in your Expo account under the earlier `com.bigbyte.charged` credentials.

---

## 9. Create a release **[you]**
1. Start with **Testing → Internal testing** (instant, add your own email as a tester) to confirm
   the build installs and ads/consent behave. Add your phone as an **AdMob test device** first so
   you don't tap live ads.
2. If on a personal account, run the required **Closed testing** (12 testers / 14 days).
3. Then **Production → Create new release**:
   - Upload `builds/Charged-1.0.0-vc5-release.aab`.
   - Release name: `1.0.0 (5)`.
   - Release notes: e.g. "First release of Charged: Battery Full Alarm."
   - Review → **Start rollout to Production**.

---

## 10. In AdMob **[you]**
- **Privacy & messaging → GDPR:** create and publish a consent message (and a US-states message if
  you serve the US). Without it, the in-app consent form can't appear and EEA/UK users get no ads.
- **app-ads.txt:** add your site URL (section 2) so AdMob can verify it.
- **Link** the AdMob app to your Play Console app once it's live, and confirm the ad unit IDs match
  those in `src/ads/adConfig.js`.

---

## Quick reference — IDs & URLs
- Package: `com.fathomstack.charged`
- AdMob App ID (Android): `ca-app-pub-2685624187820858~3600318632`
- Banner unit: `ca-app-pub-2685624187820858/2314147961`
- Native unit: `ca-app-pub-2685624187820858/5927099079`
- Privacy policy: `https://saadbinghaffar.github.io/battery-full-alarm/privacy.html`
- Repo: `https://github.com/SaadbinGhaffar/battery-full-alarm`
