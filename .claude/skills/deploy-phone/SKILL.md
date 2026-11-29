---
name: deploy-phone
description: Update / deploy / install the Darija Companion app on the user's Android phone (bump version, build signed release APK, adb install keeping data). Use when asked to "update the app on the phone", "deploy", "install on my phone", "push a new APK".
---

# Update the app on the phone

Run from the repo root (Git Bash syntax shown; works the same in PowerShell). Phone: package `com.etienne.darija`,
connected over USB with adb.

## Steps

1. **Phone connected?**
   ```
   adb devices
   ```
   Must list one device as `device` (not `unauthorized` — then ask the user to accept the USB debugging prompt).

2. **What's installed now?**
   ```
   adb shell dumpsys package com.etienne.darija | grep -E "versionCode|versionName"
   ```

3. **Bump the version** (versionCode is derived: 1.2.3 → 10203, so it must go up or the install is refused):
   ```
   npm version patch --no-git-tag-version   # fixes only
   npm version minor --no-git-tag-version   # new features
   ```
   Pick from what changed since the installed version (`git status`, `git log`). Never lower it.

4. **Build the signed release APK** (typecheck + Vite build + `cap sync` + Gradle, ~1 min):
   ```
   npm run apk
   ```
   Output: `android/app/build/outputs/apk/release/app-release.apk`. If typecheck fails, fix it or report — don't skip.

5. **Install, keeping data:**
   ```
   npm run install:phone        # = adb install -r <apk>
   ```

6. **Verify:** rerun step 2; versionName must match `package.json`.

## Never

- Never `adb uninstall` or uninstall to "fix" an install error: it erases IndexedDB (all the user's data;
  JSON export is the only backup).
- Never regenerate / overwrite `keystore/darija-release.jks` or `android/keystore.properties` (`npm run keystore`):
  a different signing key means the APK can't update the installed app. If they're missing, stop and ask.
- `INSTALL_FAILED_UPDATE_INCOMPATIBLE` = signature mismatch → stop and ask, don't uninstall.
  `INSTALL_FAILED_VERSION_DOWNGRADE` → bump the version (step 3) and rebuild.
- Don't commit the version bump unless asked.
