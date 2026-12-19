# Google Play Submission Checklist — Charged

Everything needed to publish `com.fathomstack.charged`. Work top to bottom. Items marked
**[you]** can only be done by you in the Play Console / AdMob; the rest is already prepared in
this repo.

---

## Release log

### Version 1.1.0 (2026-12-19, versionCode 15; 12 was cancelled, 13 failed, 14 had the repeat-ringing bug): paid app, no ads
Charged is now **free to install, with a 3-day trial and then a paid plan**. Before releasing:
1. Follow README → *Paid access → Store setup* (Play products, service-account JSON). RevenueCat and
   the key are done. **The app now locks after the trial, so the products must be active first.**
2. Push `docs/` so `terms.html` and the new `privacy.html` are live: the paywall links to both.
3. Update these Play Console forms: Ads → **No**, Content rating → Digital purchases **Yes**, Data
   safety → section 6 below, Sign in details → **Yes, restricted**, with the code from
   the gitignored `credentials/review-code.txt` in the Password field. Google's reviewers can't use
   free trials or buy plans, so the app has an access code (plans screen → "Have an access code?")
   that unlocks everything for 30 days and can be reused. Only its hash is in the app
   (`REVIEW_CODE_SHA256`): to change it, change the file, the hash and Play Console together.
   Target audience → **13+** (it had 9-12 ticked, which brings in the Families policy).
4. Say "3-day free trial, then a paid plan" in the store description, and remove any "free" claims in
   all 11 languages.
5. Leave `docs/app-ads.txt` and the AdMob units alone until hardly anyone is on 1.0.x: those versions
   still show ads.

Build note: `eas.json` runs Gradle with `--max-workers=2`. Build 13 ran out of memory when R8 and the
C++ compile ran at the same time.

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
- Free or paid: **Free** (the plan is an in-app purchase; a "Paid" app can't offer a trial)
- Accept the declarations.

---

## 4. Store listing

Paste everything from `store/play-store-listing.md` and upload the graphics from `store/`.

---

## 5. App content / policy forms **[you]**

### 5a. Privacy policy
Paste: `https://saadbinghaffar.github.io/battery-full-alarm/privacy.html`

### 5b. Ads
- "Does your app contain ads?" → **No** (from 1.1.0).

### 5c. Content rating (IARC questionnaire)
- Category: **Utility / Productivity / Other**
- Violence, sexual content, profanity, drugs, gambling → **No** to all
- Does the app share user location? → **No**
- Digital purchases → **Yes**
- "Does the app contain ads?" → **No**
- Expected result: **Everyone / PEGI 3**.

### 5d. Target audience & content
- Target age group: **13+** (do **not** select an under-13 group — that triggers the stricter
  Families policy).
- "Is your app designed for children?" → **No**.

### 5e. Data safety  → see section 6 below.

### 5f. Government app / Financial features / Health → **No**.

### 5g. Foreground service permissions → see section 7 below. ⚠️ Important.

---

## 6. Data safety form answers **[you]**

**Does your app collect or share any of the required user data types?** → **Yes** (RevenueCat, for
purchases)

**Is all collected data encrypted in transit?** → **Yes**
**Do you provide a way for users to request data deletion?** → **Yes**: by email, see the privacy policy.

| Data type | Collected | Shared | Purpose | Optional? |
| --- | --- | --- | --- | --- |
| Financial info → Purchase history | Yes | No | App functionality, Analytics | Required |
| Device or other IDs (hashed app-scoped ID) | Yes | No | App functionality, Fraud prevention | Required |

> RevenueCat is a service provider, so this is "collected", not "shared". Check the answers against
> revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety before
> submitting. Battery data, charge history and the PIN never leave the phone, so they aren't declared.

---

## 7. ⚠️ Foreground service declarations (most likely rejection point) **[you]**

From version code 4 the app declares **one** foreground-service type, `specialUse`. The alarm now
plays through a native alarm player, so `FOREGROUND_SERVICE_MEDIA_PLAYBACK` is gone: if Play still
lists it from an older bundle, it disappears once the new bundle replaces the old one.

### 7a. `FOREGROUND_SERVICE_SPECIAL_USE`  — the "Background alarm" feature
- Tasks: tick **Other**.
- Video link: an unlisted video that shows how the user starts it. Open Charged, Settings →
  Background alarm on, press Home, pull down the shade to show "Charged is watching your battery",
  then the alarm ringing at the target and STOP ALARM.
- Description to submit:
> "Charged is a battery alarm. While one of its alarms is switched on, a foreground service with an
> always-visible notification watches the battery and rings an alarm the moment the battery reaches
> the charge level the user chose, gets low, overheats, or the charger is unplugged while the
> anti-theft alarm is armed, even with the app closed or the screen off. It also opens the charging
> display if the user turned on "Show on lock screen". It must start immediately and run without
> interruption: if it is paused or deferred (WorkManager runs at most every 15 minutes), the alarm
> would ring too late or not at all. No other foreground service type covers battery monitoring. The
> user can stop it anytime in the app by switching off Background alarm, Anti-theft and Show on lock
> screen."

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
Version 1.1.0 (15) goes straight to **Production** (organization account, so no testing track).
1. Upload the `.aab` from `builds/` and paste the notes from `store/listing/<locale>/release_notes.txt`,
   each wrapped in its language tag (`<en-US>…</en-US>`).
2. **Next → Save** only queues it in Publishing overview. Creating products needs this step first.
3. Before **Submit for review**: the three products are active, RevenueCat shows the Google key as
   valid, the store listing is queued too, and the foreground-service video shows Background alarm.

Products (created 2026-12-19, active, priced in all countries): `charged_pro_monthly` (base plan
`monthly`, $2.99), `charged_pro_annual` (base plan `yearly`, $9.99), `charged_pro_lifetime` (purchase
option `lifetime`, $19.99). No Play free-trial offer: the 3-day trial is in the app.

---

## Quick reference — IDs & URLs
- Package: `com.fathomstack.charged`
- Products: `charged_pro_monthly`, `charged_pro_annual`, `charged_pro_lifetime`; entitlement `pro`
- Terms: `https://saadbinghaffar.github.io/battery-full-alarm/terms.html`
- Privacy policy: `https://saadbinghaffar.github.io/battery-full-alarm/privacy.html`
- Repo: `https://github.com/SaadbinGhaffar/battery-full-alarm`
