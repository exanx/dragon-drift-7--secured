# Dragon Drift — Google Play Store Release Kit

## Store Listing Copy

- **App Name** (12 / 30 chars): `Dragon Drift`
- **Short Description** (74 / 80 chars): `Hold to rise, release to sink. Match spirit orbs and grow your sky dragon.`
- **Category**: Games → Arcade (secondary tags: Casual, Relaxing, Offline)
- **Content Rating**: Everyone (IARC) — mild fantasy storm clouds, no violence, no chat, no IAP; **Contains ads: Yes** (Google AdMob)
- **Pricing**: Free
- **Target API Level**: Android 16 (API 36) / Min SDK Android 7.0 (API 24)
- **Package ID**: `com.dragondrift.game`
- **Version**: `1.0.0` (`versionCode 1`)

### Full Description

Cast down from the Jade Throne by eight rebellious dragon tribes, the exiled Emperor Dragon must gather the shattered pieces of the sacred Dragon Pearl and reclaim the skies in **Dragon Drift** — a serene, one-button arcade flight game crafted for effortless mobile play in both portrait and landscape.

Hold anywhere to rise on the wind. Release to glide downward. Collect luminous spirit orbs in amber, lotus rose, and jade mint, chain matching trios for **Harmony** bursts, catch golden festival lanterns, take on optional **Quick Sparks** & **Sky Trials**, and grow a majestic celestial dragon across 48 alternating cultural and natural realms.

**Features**
- **Animated Chinese mythology prologue**: Begin your journey with a 4-chapter live-animated story prologue featuring the Emperor Dragon, the shattered Dragon Pearl, and the eight rebel tribes — with manual Next pacing, synced pentatonic chimes, and replay anytime from **How to Play**.
- **Pure one-button flight**: Smooth, responsive touch controls with subtle native haptics, paired with a clean HUD showing your live Light score and Tail length with compact Best records tucked right underneath.
- **Classic & Zen modes with 8 Oni dragon tribes**: Dodge Scout, Enraged, and Swift ambush dragons from eight dark jewel-toned tribes (indigo, crimson, teal, emerald, plum, bronze, cobalt, and rose) — each designed as soft, glowing serpentine spirits with unique horns, crests, wings, and tail shapes — or unwind endlessly in serene Zen Flight.
- **48 shifting realms & full day-night cycle**: Glide past pagodas, misty valleys, volcanic calderas, bamboo forests, alpine peaks, dunes, and moonlit oceans as sun and moon trace real arcs overhead.
- **Harmony trios, lanterns & Sky Pearls**: Match 3 orbs of the same color for bonus Light, grab floating lanterns for +3 Light, and catch Sky Pearls to pull nearby orbs and restore hearts.
- **Optional Quick Sparks & Sky Trials**: Every 50 lights collected, enjoy optional streak-based perks like bonus Light, speed boosts, slow-mo pulses, orb magnets, shields, and double orb value — or simply ignore them and fly at your own pace.
- **24 dragon coats & 42 cosmetics**: Unlock 10 Classic and 14 Mythic dragon coats plus customizable flight trails, tail charms, orb themes, skies, chime packs, avatar frames, and ripple styles in a clear, guided Dragon Shop with short category notes.
- **Designed for portrait & landscape**: Play comfortably on phones and tablets in either orientation, with wider open-sky HUD spacing, slimmer story narration, and two-column landscape layouts for the Shop, How to Play, Leaderboard, Profile, and menus.
- **Procedural pentatonic soundtrack**: Warm guzheng-, taiko-, and celesta-inspired audio reacts to every pickup, combo, story moment, and Oni encounter.
- **Play offline or sync globally**: No account required to play. Optionally sign in with Google to save your progress to the cloud and compete on integrity-protected daily, weekly, monthly, and all-time Light and Tail leaderboards.

## Google Play Console Assets Checklist

- [x] **App Icon (512 × 512 PNG)**: `store/assets/icon-512x512.png`
- [x] **Feature Graphic (1024 × 500 PNG)**: `store/assets/feature-graphic-1024x500.png`
- [x] **Adaptive Launcher Icons** (`mipmap-mdpi` through `mipmap-xxxhdpi` + round + foreground): generated in `android/app/src/main/res/`
- [x] **Splash Screens** (portrait & landscape, `mdpi` through `xxxhdpi`): generated in `android/app/src/main/res/`
- [ ] **Phone Screenshots (min 2, 16:9 or 9:16)**: capture live gameplay screens on Android emulator/device (Animated story prologue slide with the 8 tribes, Title screen, Classic flight with jewel-toned Oni & Harmony combo, Zen realm sunset, Shop & Coats modal in portrait or two-column landscape)
- [ ] **Privacy Policy URL**: host `store/PRIVACY_POLICY.md` at a public HTTPS URL and paste into Play Console → App content → Privacy policy
- [ ] **Ads Declaration**: Play Console → App content → Ads → **Yes, my app contains ads**
- [ ] **Account Deletion URL / Flow**: Confirm in Play Console Data Safety that account deletion is available in-app (**Profile → Delete account → Confirm Delete**)

## Data Safety Form (Play Console)

Because Dragon Drift integrates **Google AdMob** (with UMP consent) and **optional Google Sign-In / Firebase Firestore** cloud sync & leaderboards, declare accurately:

- **Does your app collect or share any of the required user data types?** → **Yes**
- **Is all user data encrypted in transit?** → **Yes** (HTTPS/TLS)
- **Do you provide a way for users to request that their data be deleted?** → **Yes** (in-app: Profile → Delete account)
- **Data types collected:**
  - **Personal info → Email address** (optional, account management only via Firebase Auth; never public; not shared)
  - **Personal info → User IDs** (optional Firebase UID & Player ID `DD-XXXXXX` for account/leaderboard sync; app functionality)
  - **Personal info → Name** (optional chosen display name shown on leaderboards; app functionality)
  - **App activity / App info and performance → Game progress & high scores** (saved locally and optionally synced to Firestore)
  - **Device or other IDs** (Advertising ID via Google AdMob for ads, analytics/fraud prevention, and consent management; may be shared with Google Mobile Ads)
- Note: Players who play offline as guests do not transmit personal account data to Firebase.

## Important Pre-Launch Steps (Required Before Production Upload)

1. **Replace Google Test AdMob IDs with your live AdMob IDs**:
   - Build the web bundle with live env vars before syncing:
     ```bash
     VITE_ADS_ENABLED=true \
     VITE_ADMOB_TESTING=false \
     VITE_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY \
     VITE_ADMOB_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY \
     VITE_ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY \
     npm run android:sync
     ```
   - Build the Android bundle with your live AdMob **App ID**:
     ```bash
     ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~ZZZZZZZZZZ npm run android:bundle
     ```
     *(You can also set `-PADMOB_APP_ID=...` in Gradle.)*
2. **Generate & back up your upload keystore** (never commit it):
   ```bash
   keytool -genkey -v -keystore dragon-drift-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias dragon-drift
   ```
   Copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your keystore path and passwords (or pass `KEYSTORE_PATH`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`).
3. **Google Sign-In note for Android WebView**:
   - The current web login uses `signInWithPopup` (Firebase Auth), which works great on web browsers, **but Google blocks embedded WebView OAuth popups on Android (`disallowed_useragent`)**.
   - Before promoting Google Sign-In on Play Store, either add native Android Google Sign-In (`@capacitor-firebase/authentication` with your `google-services.json` and Play App Signing SHA-1/SHA-256 fingerprints) or disable/hide Google Sign-In on native Android for v1.0.0.
4. **Build the signed release AAB** (on a machine with Android Studio / JDK 21 & Android SDK 36):
   ```bash
   npm install
   npm run android:bundle
   ```
   Output: `android/app/build/outputs/bundle/release/app-release.aab`
5. **Upload & test**: Upload `app-release.aab` to Play Console → **Testing → Internal testing** (or **Closed testing** for new personal developer accounts), test ads, haptics, back button, audio, and local saves on a real Android device, then promote to **Production**.
6. **Future updates (preserving user data)**: Keep `applicationId` (`com.dragondrift.game`), signing keystore, Capacitor's default origin (`https://localhost`), and `dd-*` `localStorage` keys unchanged. Only increment `versionCode` and `versionName` in `android/app/build.gradle`.
