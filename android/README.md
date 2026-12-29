# Alive TV — Android, Tablet & Fire TV Project

Package ID: `com.alivetv.player`

## Option 1: Build APK in the Cloud (No Android Studio Needed — ~2 mins)
1. Create a **private** GitHub repository and upload all files from this zip.
2. (Optional) In GitHub → **Settings → Secrets and variables → Actions**, add:
   - `CHARTBOOST_APP_ID`
   - `CHARTBOOST_APP_SIGNATURE`
3. Open the **Actions** tab → run **Build Alive TV APK**.
4. Download **`AliveTV-debug-apk`** from the workflow run artifacts, unzip it, and sideload **`AliveTV-debug.apk`** onto your Android phone, tablet, Android TV, or Amazon Firestick!

## Option 2: Build Locally in Android Studio
1. Open this folder in Android Studio (**File → Open**).
2. Add your Chartboost keys to `gradle.properties` (never commit secrets publicly):
   ```properties
   CHARTBOOST_APP_ID=your_app_id
   CHARTBOOST_APP_SIGNATURE=your_app_signature
   ```
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Sideload `app/build/outputs/apk/debug/app-debug.apk` via USB (`adb install app-debug.apk`) or the Downloader app on Firestick.

## Chartboost Locations Wired
- `VPN_Gate` — Interstitial (before VPN switcher)
- `Player_Banner` — Banner (below non-fullscreen player)
- `Help_Us_Reward` — Rewarded (opt-in support button, unlocks 2h ad-free)
