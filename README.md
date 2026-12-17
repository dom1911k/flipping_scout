# Rack

A personal Android app for training in a home gym, eating enough at regular times, and steering
both by phase (getting back into it, cutting, maintaining, building). One person, one Pixel. It
works offline and has no accounts and no cloud.

The full description is in [`docs/SPEC.md`](docs/SPEC.md). The mock-ups are in
[`docs/mockups.html`](docs/mockups.html) (download it and open it in a browser).

| Stage | What | State |
|---|---|---|
| 0 | Foundation, look, phone tests, mock-ups | done |
| 1a | Train | done |
| 1b | First eating and weighing | done |
| 2 | Eat | this build |
| 3 | Steer | |
| 4 | AI helper | |
| 5 | Look back | |

## Install on the phone

1. Open the newest release on the phone: this repository → **Releases**.
2. Tap `Rack-v….apk`, open the download and tap **Install**. Android asks once to allow installs
   from your browser.

After that, updates come from inside the app: a quiet card on **Today** when a new version
exists, or **Settings → App updates → Check**. Android asks once more, this time to allow Rack to
install updates. Never uninstall to update: that deletes your data.

## Make a release

One-time setup: Android only installs an update signed with the same key as the installed app.
Rack has its own key (`rack-release.jks`, alias `rack`), kept outside this repository. Add two
secrets to this repository (**Settings → Secrets and variables → Actions → New repository
secret**): `ANDROID_KEYSTORE_BASE64` (the key file as base64 text) and `ANDROID_KEYSTORE_PASSWORD`.
Keep the key file and its password somewhere safe for good: without them, no update can be
installed over the app, and GitHub never shows a secret again.

Then for every release:

1. Repository → **Actions** → **Android release** → **Run workflow**.
2. Type a version higher than the last one, e.g. `0.2.0`.
3. After about 5 minutes the APK is on the **Releases** page, and the app offers the update.

## Food database

Search works offline from the German food database BLS 4.0 (Max Rubner-Institut, licence CC BY
4.0). It can only be downloaded by hand, so it's imported once on the phone: download
`BLS_4_0_Daten_2025_DE.xlsx` from https://doi.org/10.25826/Data20251217-134202-0, then
**Settings → Food data → Choose the file**. Scanned packs come from Open Food Facts (ODbL).

## Restore a backup

Rack writes a backup every day to `Documents/Rack/Backups` (the last 7 days) and
**Send backup** puts a copy on Drive or in a mail.

- **Same phone:** Settings → Data and backup → tap a backup under Restore.
- **New phone, or after reinstalling:** install Rack, then Settings → Data and backup →
  **Choose a backup file…** and pick the newest `rack-….json` from `Documents/Rack/Backups`,
  Drive or your mail. (After a reinstall Android hides the old backup folder from the app, which
  is why it goes through the file picker.)

Restoring replaces everything in the app. What was there before is saved first as a
`before-restore-….json` file in the same folder.

## For development

```bash
npm install
npm run dev          # the app in a browser (the phone-only parts are switched off)
npm test             # unit tests
npm run screens      # screenshots at Pixel 9 size, light and dark, into .cache/screens
```

The rules (training, food, steering) live in `src/engine` as plain functions, and every number
from the spec is in `src/engine/tuning.ts`. Android code is in `android/app/src/main/java`.
Nothing personal is ever committed: no weights, records, photos, exports, backups or API keys.
