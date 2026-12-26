<p align="center">
  <img src="docs/play-store/graphics/feature-graphic-1024x500.png" alt="Vaultlet" width="100%">
</p>

# Vaultlet

An offline, encrypted vault for your cards, bank details, IDs and passwords. Everything stays on the phone: no account, no cloud, no ads, no tracking, and the release app doesn't even ask for internet permission.

|              |                                                                                   |
| ------------ | --------------------------------------------------------------------------------- |
| **Version**  | 1.0.1 (versionCode 2)                                                             |
| **Platform** | Android 7.0+ (64-bit ARM). iOS is planned, but hasn't been built or tested yet.   |
| **Package**  | `com.vaultlet.pocketvault`                                                        |
| **Built on** | Expo SDK 57, React Native 0.86, TypeScript                                        |
| **Privacy**  | [Privacy policy](https://irfan106.github.io/vaultlet-privacy/privacy-policy.html) |

## Screenshots

|                                       Home                                       |                                       Cards                                        |                                           Card details                                           |
| :------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------: |
| <img src="docs/play-store/screenshots/1-home.png" alt="Home screen" width="260"> | <img src="docs/play-store/screenshots/2-cards.png" alt="Cards screen" width="260"> | <img src="docs/play-store/screenshots/3-card-details.png" alt="Card details screen" width="260"> |

|                                         Documents                                          |                                         Document details                                         |                                         Reminders                                          |
| :----------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------: |
| <img src="docs/play-store/screenshots/4-documents.png" alt="Documents screen" width="260"> | <img src="docs/play-store/screenshots/5-document.png" alt="Document details screen" width="260"> | <img src="docs/play-store/screenshots/6-reminders.png" alt="Reminders screen" width="260"> |

The screenshots use made-up people and banks, and published test card numbers.

## Features

**Cards**

- Credit and debit cards with number, expiry, CVV, PIN, limits, bill dates and spend targets
- Scan a card with the camera, or type it in
- Card looks for many Indian cards, so the right one is easy to spot
- Benefits per category, and a "Which card?" screen that shows which card gives the most back
- Lost card kit with bank helplines and the 1930 cyber-fraud helpline

**Documents**

- Aadhaar, PAN, passport, driving licence, voter ID, vehicle RC, insurance and more
- Scan with the camera, or add photos and PDFs
- Expiry reminders and renewal checklists
- Bundles: share a set of documents (KYC, visa, travel, rental) as one PDF
- Masked sharing: hide all but the last 4 digits and add a "For KYC only" line

**Bank accounts and passwords**

- Account number, IFSC, UPI ID, customer ID and net-banking ID
- Logins with a password generator, and warnings for weak, reused or old passwords

**Everything else**

- Family members, each with their own cards and documents
- Search, bill and expiry reminders, light and dark themes
- Tidy up: finds duplicates, long-expired cards and documents with no scan
- Encrypted backup and restore, to any place you choose

## Security

| Area            | How it works                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------- |
| Database        | SQLCipher, opened with a random 256-bit data key                                                                    |
| Photos and PDFs | AES-256-GCM, sealed with the same data key                                                                          |
| PIN (6 digits)  | scrypt, then an HMAC with a non-exportable Android Keystore key. The result unwraps the data key; no PIN is stored. |
| Fingerprint     | Optional. The data key is held behind biometric authentication in the Keystore.                                     |
| Wrong PINs      | After 5, waits start at 1 minute and double up to 1 hour. Optional erase after 10.                                  |
| Auto-lock       | 30 seconds after leaving the app by default                                                                         |
| Screen          | Screenshots, recording and the recent-apps preview are blocked by default                                           |
| Clipboard       | Copies are marked sensitive and cleared after 45 seconds by default                                                 |
| Network         | Preview and production builds have no internet permission. Development builds do, because Metro needs it.           |
| Backups         | `.vaultlet` files, AES-256-GCM with a key derived from your passphrase by scrypt                                    |

**A forgotten PIN can't be recovered.** The only way back is to erase the vault and restore a backup.

The app hasn't had an independent, third-party security audit. The internal review is in [AUDIT_REPORT.md](AUDIT_REPORT.md) and [AUDIT_VERIFICATION.md](AUDIT_VERIFICATION.md), and the design is in [docs/PLAN.md](docs/PLAN.md) §5.

## Tech stack

| Part           | Used                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------- |
| App            | Expo SDK 57 (Continuous Native Generation), React Native 0.86, React 19                      |
| Navigation     | Expo Router                                                                                  |
| Data           | expo-sqlite with SQLCipher, Drizzle ORM, TanStack Query                                      |
| State, forms   | Zustand, React Hook Form, Zod                                                                |
| Crypto         | react-native-quick-crypto, expo-secure-store                                                 |
| UI             | Reanimated, Gesture Handler, Skia, FlashList, Lottie, Lucide icons                           |
| Scanning       | ML Kit text recognition (on the phone), ML Kit document scanner                              |
| Native modules | `modules/`: card OCR, hardware key, monotonic clock, progress notification, secure clipboard |

## Getting started

You need:

- Node 20 or newer (tested on 24) and npm
- Android Studio with the Android SDK
- JDK 17 or 21, with `JAVA_HOME` set (Android Studio's `jbr` folder works)
- A 64-bit ARM Android phone with USB debugging on. x86 emulators won't work, because only `arm64-v8a` is built.

Expo Go won't work, because the app uses its own native code. Install the packages:

```bash
npm install
```

Build and install the development app, and start Metro:

```bash
npm run android
```

After that, unless native code changes, starting Metro is enough:

```bash
npm start
```

## Scripts

| Command             | What it does                                       |
| ------------------- | -------------------------------------------------- |
| `npm run android`   | Build and install the Android dev app, start Metro |
| `npm start`         | Start Metro for an installed dev app               |
| `npm run prebuild`  | Regenerate the native folders from `app.config.js` |
| `npm run typecheck` | TypeScript                                         |
| `npm run lint`      | ESLint, including the layer rules below            |
| `npm test`          | Jest                                               |
| `npm run format`    | Prettier                                           |
| `npm run doctor`    | expo-doctor                                        |

Run typecheck, lint and tests before every commit.

## Project structure

```
src/
  app/            screens (Expo Router), kept thin
  components/     feature UI
  design-system/  tokens, theme, basic components
  hooks/          connect the UI to services and stores
  services/       crypto, auth, database, storage, documents, scanner, notifications, backup
  stores/         Zustand stores
  interfaces/     shared types
  validation/     Zod schemas
  constants/ utils/ assets/
modules/          local native modules
plugins/          Expo config plugins
scripts/          generators for brand assets, splash and card catalogue
docs/             plan, privacy policy, Play Store material
```

ESLint enforces the layers: components can't import services or stores, and services can't import React or UI code.

`android/` and `ios/` are generated and git-ignored. Never edit them. Change `app.config.js` or add a plugin in `plugins/`, then run `npm run prebuild`.

## Variants

Set `APP_VARIANT` to choose one. Each has its own name and package, so all three can be installed side by side.

| Variant                 | App name         | Package                            |
| ----------------------- | ---------------- | ---------------------------------- |
| `development` (default) | Vaultlet Dev     | `com.vaultlet.pocketvault.dev`     |
| `preview`               | Vaultlet Preview | `com.vaultlet.pocketvault.preview` |
| `production`            | Vaultlet         | `com.vaultlet.pocketvault`         |

## Release build

1. Raise `version` and `android.versionCode` in `app.config.js`, and `version` in `package.json`. Play refuses a versionCode it has already seen.
2. Put the upload key settings in `~/.gradle/gradle.properties` or environment variables, **never in this repository**: `VAULTLET_UPLOAD_STORE_FILE`, `VAULTLET_UPLOAD_STORE_PASSWORD`, `VAULTLET_UPLOAD_KEY_ALIAS`, `VAULTLET_UPLOAD_KEY_PASSWORD`.
3. Generate the production project and build the bundle (PowerShell):

```powershell
$env:APP_VARIANT = 'production'
$env:NODE_ENV = 'production'
npx expo prebuild --clean --platform android --no-install
cd android
.\gradlew.bat app:bundleRelease "-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m" "-Pkotlin.daemon.jvmargs=-Xmx2048m"
```

The bundle is written to `android/app/build/outputs/bundle/release/app-release.aab`. Production builds fail without the upload key, so a debug-signed bundle can't reach Play.

Clear `APP_VARIANT` and run `npm run prebuild` before going back to development builds.

## Documentation

- [docs/PLAN.md](docs/PLAN.md): full plan, security design and phase checklist
- [RELEASE_READINESS.md](RELEASE_READINESS.md): release checks
- [docs/privacy-policy.md](docs/privacy-policy.md): privacy policy source
- [docs/play-store/listing.md](docs/play-store/listing.md) and [data-safety.md](docs/play-store/data-safety.md): Play Store text and form answers
- [docs/THIRD_PARTY.md](docs/THIRD_PARTY.md): third-party data and licences

## Disclaimer

Vaultlet is an independent app. It isn't affiliated with, endorsed by or connected to any bank, card network or government body.
