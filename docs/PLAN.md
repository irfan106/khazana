# Vaultlet — Implementation Plan

> Vaultlet — a small, personal, offline-first vault for credit/debit cards, IDs and documents.
> React Native + Expo (CNG, `app.config.js`), iOS + Android.
> Status: **planning** · Last updated: 2026-09-30

---

## 0. Defaults (change anytime)

| Decision             | Default                                                       | Where to change                      |
| -------------------- | ------------------------------------------------------------- | ------------------------------------ |
| App name / bundle id | `Vaultlet` / `com.vaultlet.pocketvault`                       | `app.config.js`                      |
| Package manager      | `npm`                                                         | —                                    |
| Display font         | **Manrope** (300 display, 400 body, 500/600 labels)           | `design-system/tokens/typography.ts` |
| CVV                  | Optional field, **off by default**, masked, reveal needs auth | Settings → Security                  |
| Backup               | Local encrypted `.vaultlet` file (share / import)             | —                                    |
| Currency             | INR default, per-card override                                | Settings                             |
| Theme                | System (light/dark), manual override                          | Settings → Appearance                |

Nice-to-have list (Section 12) stays parked until core v1 is done.

---

## 1. Principles

1. **Offline-first, zero servers.** No analytics, no remote calls. Data leaves device only via user-initiated export/share.
2. **Encrypted at rest, always.** DB + files encrypted with a device key; nothing sensitive in plaintext on disk (including image caches).
3. **UI thread animations.** All motion via Reanimated worklets / Skia. No JS-thread `Animated`.
4. **Thin routes, fat features.** `src/app` only composes screens; logic lives in hooks/services.
5. **Typed end-to-end.** DB schema (drizzle) → interfaces → zod forms → UI.
6. **CNG.** `ios/` + `android/` are generated, git-ignored, never hand-edited. Native changes = config plugins.

---

## 2. Tech stack

| Concern             | Library                                                                                                 | Notes                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Runtime             | Expo SDK (latest at scaffold), New Architecture                                                         | Dev client, not Expo Go                               |
| Routing             | `expo-router` (typed routes, `Stack.Protected`)                                                         | Auth gate via protected groups                        |
| Animation           | `react-native-reanimated` v4 + `react-native-worklets`                                                  | Springs, layout animations                            |
| Gestures            | `react-native-gesture-handler`                                                                          | Card stack pan, sheet drag                            |
| Graphics            | `@shopify/react-native-skia`                                                                            | Card surface, shine, noise, progress stripes          |
| Glass / gradients   | `expo-blur`, `expo-linear-gradient`                                                                     | Frosted surfaces, tab bar                             |
| Sensors             | `expo-sensors` (`DeviceMotion`)                                                                         | Card tilt / light reflection                          |
| Haptics             | `expo-haptics`                                                                                          | Every meaningful interaction                          |
| DB                  | `expo-sqlite` (**SQLCipher** enabled) + `drizzle-orm` + `drizzle-kit`                                   | Typed schema + migrations                             |
| Secure keys         | `expo-secure-store`                                                                                     | Keychain / Keystore, `WHEN_UNLOCKED_THIS_DEVICE_ONLY` |
| Crypto              | `react-native-quick-crypto` (+ `react-native-nitro-modules`)                                            | AES-256-GCM, scrypt, randomBytes                      |
| Biometrics          | `expo-local-authentication`                                                                             | Face ID / Touch ID / Android BiometricPrompt          |
| Non-sensitive prefs | `react-native-mmkv`                                                                                     | Theme, onboarding flag, UI prefs                      |
| State               | `zustand` (session/UI) + `@tanstack/react-query` (data)                                                 |                                                       |
| Forms               | `react-hook-form` + `zod` + `@hookform/resolvers`                                                       |                                                       |
| Lists               | `@shopify/flash-list`                                                                                   |                                                       |
| Keyboard            | `react-native-keyboard-controller`                                                                      | Smooth keyboard-aware forms                           |
| Images              | `expo-image` (**cachePolicy none/memory** for decrypted), `expo-image-picker`, `expo-image-manipulator` |                                                       |
| Files               | `expo-file-system` (new `File`/`Directory` API), `expo-document-picker`, `expo-sharing`                 |                                                       |
| PDF view            | `react-native-pdf` + `react-native-blob-util` + `@config-plugins/react-native-pdf`                      |                                                       |
| Card OCR            | `expo-camera` + local `modules/card-ocr` (ML Kit / Vision)                                              | Photo → OCR → parse                                   |
| Doc scan            | `react-native-document-scanner-plugin`                                                                  | VisionKit (iOS) / ML Kit (Android), edge detect       |
| Notifications       | `expo-notifications` (local only)                                                                       | Due / expiry reminders                                |
| Privacy             | `expo-screen-capture`, `expo-clipboard`                                                                 | Screenshot block, clipboard auto-clear                |
| Icons               | `react-native-svg` + `lucide-react-native` + custom network SVGs                                        |                                                       |
| Dates / money       | `date-fns`, `Intl.NumberFormat`                                                                         | Money stored as integer minor units                   |
| Misc                | `expo-crypto` (UUID), `expo-localization`, `expo-font`, `expo-splash-screen`, `expo-system-ui`          |                                                       |
| Quality             | TypeScript strict, ESLint (`eslint-config-expo`), Prettier, Jest (`jest-expo`) + RNTL, Maestro E2E      |                                                       |

> **Windows note:** Android builds run locally (`npx expo run:android`). iOS dev builds go through **EAS Build** (cloud) → install on device; no Mac needed.

---

## 3. Project structure

```
vaultlet/
├── app.config.js                 # CNG config, variants, plugins
├── eas.json                      # development / preview / production
├── drizzle.config.ts
├── babel.config.js               # inline-import for .sql migrations
├── tsconfig.json                 # strict, paths: "@/*" -> "src/*"
├── plugins/                      # custom config plugins (only when needed)
├── docs/                         # PLAN.md, ADRs, design notes
├── e2e/                          # Maestro flows
└── src/
    ├── app/                      # expo-router routes (thin)
    │   ├── _layout.tsx           # providers + protected groups
    │   ├── (onboarding)/
    │   │   ├── _layout.tsx
    │   │   ├── index.tsx         # 4-step intro
    │   │   ├── create-pin.tsx
    │   │   └── biometrics.tsx
    │   ├── lock.tsx
    │   └── (app)/
    │       ├── _layout.tsx       # Stack: tabs + modals + sheets
    │       ├── (tabs)/
    │       │   ├── _layout.tsx   # custom glass tab bar w/ center "+"
    │       │   ├── index.tsx     # Home
    │       │   ├── cards.tsx     # Card stack
    │       │   ├── documents.tsx
    │       │   └── settings.tsx
    │       ├── add.tsx           # "+" action sheet (Card / Document)
    │       ├── search.tsx
    │       ├── cards/
    │       │   ├── [id].tsx      # detail sheet
    │       │   ├── [id]/edit.tsx
    │       │   ├── new.tsx
    │       │   └── scan.tsx
    │       ├── documents/
    │       │   ├── [id].tsx
    │       │   ├── [id]/edit.tsx
    │       │   ├── [id]/viewer.tsx
    │       │   └── new.tsx       # ?type=passport
    │       ├── reminders.tsx
    │       └── settings/
    │           ├── security.tsx
    │           ├── appearance.tsx
    │           ├── notifications.tsx
    │           ├── backup.tsx
    │           └── about.tsx
    ├── design-system/
    │   ├── tokens/               # colors, spacing, radius, typography, shadows, motion, cardThemes
    │   ├── theme/                # ThemeProvider, useTheme, light.ts, dark.ts
    │   └── primitives/           # Text, Button, IconButton, GlassSurface, Sheet, TextField,
    │                             # Chip, ProgressBar, Switch, Divider, Screen, Skeleton, Toast
    ├── components/
    │   ├── cards/                # CardStack, StackedCard, CardFace, CardBack, CardFlip,
    │   │                         # CardShine, CardActionsRow, CardPreview, NetworkLogo, ThemePicker
    │   ├── documents/            # DocumentTile, DocumentGallery, FieldRow, ExpiryBadge
    │   ├── onboarding/           # OnboardingSlide, ProgressSegments, FloatingCard
    │   ├── security/             # PinPad, PinDots, PrivacyShield, RevealField, CopyField
    │   ├── home/                 # SummaryCard, UtilizationRing, UpcomingList
    │   └── common/               # Header, TabBar, EmptyState, SectionHeader, ConfirmDialog
    ├── services/
    │   ├── crypto/               # keys.ts, aes.ts, kdf.ts, random.ts
    │   ├── db/                   # client.ts, schema/*.ts, migrations/
    │   ├── repositories/         # cardRepo, documentRepo, fileRepo, reminderRepo, tagRepo
    │   ├── storage/              # encryptedFileStore.ts, tempFiles.ts
    │   ├── auth/                 # pin.ts, biometrics.ts, vault.ts (lock/unlock), autoLock.ts
    │   ├── notifications/        # scheduler.ts, channels.ts
    │   ├── scanner/              # cardOcr.ts, parseCard.ts, documentScan.ts
    │   ├── backup/               # export.ts, import.ts, format.ts
    │   └── clipboard/            # secureCopy.ts
    ├── hooks/                    # useCards, useCard, useDocuments, useVault, useAutoLock,
    │                             # useSecureCopy, useTilt, useHaptics, useReducedMotion, useReveal
    ├── stores/                   # sessionStore.ts, settingsStore.ts (MMKV-persisted)
    ├── interfaces/               # card.ts, document.ts, reminder.ts, backup.ts, common.ts
    ├── validation/               # cardSchema.ts, documentSchemas/*.ts, pinSchema.ts
    ├── utils/                    # luhn, cardNetwork, verhoeff, masks, formatters, money, dates
    ├── constants/                # documentTypes.ts (registry), banks.ts, config.ts
    └── assets/                   # fonts/, images/, networks/*.svg, textures/noise.png
```

**Import rules**

- `app/` → may import anything.
- `components/` → `design-system`, `hooks`, `interfaces`, `utils`. Never `services` directly.
- `hooks/` → `services`, `stores`.
- `services/` → never React / UI.
- `design-system/` → no app imports at all.

Enforced with ESLint `no-restricted-imports` per folder.

---

## 4. Configuration (`app.config.js`)

- **Variants** via `APP_VARIANT` env (`development | preview | production`):
  - different `name` (`Vaultlet Dev`), `ios.bundleIdentifier` / `android.package` suffix (`.dev`, `.preview`) → all three coexist on device.
- `newArchEnabled: true`, `userInterfaceStyle: "automatic"`, `scheme: "vaultlet"`.
- `ios`:
  - `infoPlist`: `NSFaceIDUsageDescription`, `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`.
  - `entitlements`: `com.apple.developer.default-data-protection = NSFileProtectionComplete`.
  - `supportsTablet: false` (v1).
- `android`:
  - `allowBackup: false` (no adb / Google auto-backup of app data).
  - `permissions`: `USE_BIOMETRIC`, `CAMERA`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM` (reminders).
  - `blockedPermissions`: `RECORD_AUDIO`, storage perms. _(Optional, production only: block `INTERNET` → hard offline guarantee.)_
  - `edgeToEdgeEnabled: true`.
- `plugins`:
  - `expo-router`, `expo-font` (embed Manrope), `expo-splash-screen`
  - `["expo-sqlite", { useSQLCipher: true }]`
  - `expo-secure-store`, `["expo-local-authentication", { faceIDPermission }]`
  - `["expo-camera", { cameraPermission }]`, `expo-image-picker`, `expo-notifications`
  - `@config-plugins/react-native-pdf`, `react-native-document-scanner-plugin`
  - `expo-build-properties` (min SDK / iOS deployment target if libs require)
- `eas.json`: `development` (developmentClient, internal), `preview` (internal APK / ad-hoc), `production` (store).

---

## 5. Security architecture

### 5.1 Keys

```
DEK  = 32 random bytes (Data Encryption Key) — generated once at onboarding
        │
        ├─► SQLCipher key (hex)            → encrypts vault.db
        └─► AES-256-GCM key                → encrypts every file blob

Unlock paths (both yield the same DEK):
  A) Biometric: DEK stored in SecureStore with requireAuthentication=true
                (item: vault.dek.bio, accessible WHEN_UNLOCKED_THIS_DEVICE_ONLY)
  B) PIN:       KEK = scrypt(PIN, salt, N=2^15, r=8, p=1) → wrappedDEK = AES-GCM(KEK, DEK)
                (items: vault.pin.salt, vault.dek.wrapped in SecureStore, no biometric flag)
```

- DEK lives **only in memory** inside `services/crypto/keys.ts` (module-private). Never in zustand, never logged.
- On lock: close DB connection, zero DEK reference, purge temp decrypted files, clear React Query cache.
- Wrong PIN: exponential back-off (1, 2, 4… min after 5 fails); optional "wipe after 10 fails" setting.
- Change PIN = re-wrap DEK (no data re-encryption).
- **iOS reinstall edge case:** keychain survives uninstall. On first launch, if MMKV `installed` flag missing → delete SecureStore items before onboarding.

### 5.2 Data at rest

- `vault.db` — SQLCipher, `PRAGMA key` on open, `PRAGMA cipher_memory_security = ON`.
- Files — `documentDirectory/vault/<uuid>.bin`, format: `[version:1][iv:12][ciphertext][tag:16]`. Thumbnails encrypted the same way.
- Decrypted images → in-memory base64 → `expo-image` with `cachePolicy="none"`. **Never** disk-cached.
- PDFs need a real file → decrypt to `cacheDirectory/tmp/<uuid>.pdf`, deleted on viewer close + on lock + on app start sweep.

### 5.3 Runtime privacy

- **Auto-lock:** `AppState` → on `background` store timestamp; on `active`, lock if elapsed > timeout (Immediate / 30s / 1m / 5m / 15m).
- **App-switcher shield:** iOS — on `inactive`, render full-screen shield (`<PrivacyShield />`). Android — JS overlays render too late for the recents snapshot (verified on device), so the "Block screenshots" setting applies FLAG_SECURE app-wide, which blanks the recents preview and blocks captures. Default on (off only in dev builds).
- **Screenshots:** `expo-screen-capture` prevent on sensitive screens (card detail, document viewer, reveal). Toggle in settings.
- **Reveal:** full number / CVV masked by default. Reveal requires biometric (setting), auto re-mask after 20s.
- **Clipboard:** `secureCopy()` copies, shows toast with countdown, clears after N seconds (default 45) if clipboard still holds our value.
- **List queries** select only display columns (`last4`, bank, theme). Full PAN/CVV fetched on demand by `cardRepo.getSecret(id)`.

### 5.4 Backup format (`.vaultlet`)

```
magic "VLT1" | version | kdf params | salt(16) | iv(12) | AES-GCM( gzip( JSON bundle ) ) | tag
JSON bundle = { schemaVersion, exportedAt, cards[], documents[], files[{id, mime, dataB64}], reminders[], tags[] }
```

- Key = scrypt(passphrase, salt). Passphrase separate from PIN, min 8 chars + strength meter.
- Import: decrypt → zod-validate → preview counts → **Merge** (skip duplicates by id) or **Replace all**.

---

## 6. Data model (drizzle / SQLite)

Money stored as integer **minor units** + ISO currency. Dates as ISO strings. All tables: `id TEXT PK (uuid)`, `created_at`, `updated_at`, `archived_at NULL`.

**cards**

| column                  | type      | note                                                                 |
| ----------------------- | --------- | -------------------------------------------------------------------- |
| nickname                | text      | "Regalia"                                                            |
| issuer                  | text      | bank name                                                            |
| network                 | text enum | visa, mastercard, rupay, amex, discover, diners, jcb, maestro, other |
| kind                    | text enum | credit, debit, prepaid, forex                                        |
| holder_name             | text      |                                                                      |
| pan                     | text      | full number (DB encrypted)                                           |
| last4                   | text      | for lists                                                            |
| exp_month / exp_year    | int       |                                                                      |
| cvv                     | text null | only if user opts in                                                 |
| currency                | text      | INR                                                                  |
| credit_limit            | int null  | minor units                                                          |
| outstanding             | int null  | manual                                                               |
| statement_day / due_day | int null  | 1–31                                                                 |
| theme_id                | text      | card theme preset                                                    |
| is_frozen               | bool      | visual label only                                                    |
| is_favorite             | bool      |                                                                      |
| sort_order              | real      | fractional ordering for drag-reorder                                 |
| notes                   | text null |                                                                      |

**documents**

| column                           | type        | note                                                                                           |
| -------------------------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| type                             | text        | registry key: aadhaar, pan, passport, driving_licence, voter_id, vehicle_rc, insurance, custom |
| title                            | text        |                                                                                                |
| number                           | text null   |                                                                                                |
| holder_name                      | text null   |                                                                                                |
| issued_on / expires_on           | text null   |                                                                                                |
| issuer                           | text null   |                                                                                                |
| fields                           | text (JSON) | type-specific extra fields, zod-validated per type                                             |
| is_favorite / sort_order / notes |             |                                                                                                |

**document_files** — `document_id FK`, `role` (front/back/page/pdf), `mime`, `path`, `thumb_path`, `size`, `position`.

**reminders** — `entity_type` (card/document), `entity_id`, `kind` (bill_due / card_expiry / doc_expiry / custom), `lead_days`, `fire_at`, `repeat` (none/monthly), `notification_id`, `enabled`.

**tags** + **entity_tags** (many-to-many).

Migrations: `drizzle-kit generate` → `.sql` bundled via `babel-plugin-inline-import` → `useMigrations()` runs after unlock, before app renders.

---

## 7. Design system

### 7.1 Direction

Misty, frosted, calm — from the reference: pale blue-grey canvas, navy accents, frosted white glass panels, soft big shadows, thin elegant display type, generous whitespace. Dark mode = deep navy night, same glass language.

### 7.2 Tokens

- **Color (light)**: `canvas #EEF2F7`, `canvasDeep #C9D3E1` (bottom fade), `surface rgba(255,255,255,0.62)`, `surfaceStrong #FFFFFF`, `ink #0F1B2D`, `inkMuted #6B7A90`, `primary #2F4A7A`, `primaryPressed #243B63`, `border rgba(255,255,255,0.7)`, `hairline rgba(15,27,45,0.08)`, `success #2F8F6B`, `warning #C98A2B`, `danger #C2493D`.
- **Color (dark)**: `canvas #0B1220`, `canvasDeep #141E33`, `surface rgba(30,42,66,0.55)`, `ink #E8EEF7`, `inkMuted #8C9AB3`, `primary #7FA2DB`, …
- **Spacing**: 4-pt scale `xs 4, sm 8, md 12, lg 16, xl 24, 2xl 32, 3xl 48`.
- **Radius**: `sm 10, md 16, lg 22, card 24, sheet 32, pill 999`.
- **Typography (Manrope)**: `display 40/44 300`, `title 28/34 300`, `headline 20/26 500`, `body 16/22 400`, `label 14/18 500`, `caption 12/16 400`, `mono` (tabular numbers via `fontVariant: ['tabular-nums']`).
- **Shadow**: RN `boxShadow` (New Arch, cross-platform): `soft 0 12 32 rgba(47,74,122,0.12)`, `lifted 0 24 48 rgba(47,74,122,0.18)`.
- **Motion** (`tokens/motion.ts`):
  - `spring.snappy {damping 20, stiffness 320}` — buttons, toggles
  - `spring.gentle {damping 24, stiffness 180}` — sheets, screens
  - `spring.stack {damping 21, stiffness 190}` — card stack (prototype-tuned)
  - `spring.bouncy {damping 12, stiffness 220}` — success moments
  - `duration.fast 150, base 250, slow 400`, easing `Easing.bezier(0.2, 0.8, 0.2, 1)`
- **Card themes** (`tokens/cardThemes.ts`): `frost` (reference slate→white), `midnight`, `graphite`, `aurora`, `emerald`, `sand`, `rosegold`, `obsidian`. Each: gradient stops, angle, foreground color, shine intensity.

### 7.3 Primitives (all theme-aware, pressable ones with haptic + scale-down spring)

`Screen` (safe area + canvas gradient), `Text` (variant prop), `Button` (primary / glass / ghost, loading state), `IconButton` (round glass), `GlassSurface` (BlurView + tint + hairline border), `Sheet` (custom Reanimated bottom sheet with detents + drag-to-dismiss), `TextField` (floating label, mask support, error shake), `Chip`, `ProgressBar` (Skia striped, animated fill), `Switch`, `Skeleton` (shimmer), `Toast` (top, springy), `Divider`.

### 7.4 Accessibility

Respect `useReducedMotion()` → swap springs for fades. Dynamic type up to 1.3×. All icon buttons labelled. Card stack exposes `accessibilityActions` (next / previous). Contrast AA on both themes.

---

## 8. Features — implementation detail

### 8.1 Onboarding

- 4 slides, horizontal paging (`Animated.ScrollView` + `scrollX` shared value).
- Segmented progress bar at top fills per slide (as in reference "4/4").
- Hero: floating 3D card (Skia) with slow idle bob + gyro tilt; each slide changes card theme with cross-fade.
- Text: staggered fade-up (`FadeInDown.delay(i*60).springify()`).
- Buttons: Skip (glass) / Next → Get Started (primary). Last slide → `create-pin`.
- **Create PIN**: 6 digits, enter + confirm, PinDots fill animation, shake on mismatch.
- **Biometrics**: explain, enable → test `authenticateAsync`, store bio DEK copy. Skip allowed.
- Completion: DEK generated, DB created + migrated, MMKV `onboarded=true`, route to Home with a card "deal-in" animation.

### 8.2 Lock screen

- Canvas gradient, app mark, greeting.
- Auto-prompt biometrics on mount (if enabled); fallback PinPad.
- PinPad keys: scale + haptic; wrong PIN → dots shake + `notificationAsync(Error)`; back-off timer shown.
- Unlock success → DEK in memory → open DB → migrations → `sessionStore.unlocked = true` → protected group renders with fade/scale-in.

### 8.3 Navigation shell

- `(app)/(tabs)` with **custom tab bar**: floating glass pill, 4 tabs + center raised navy "+" button (as reference). Active tab icon morphs (fill + label color), center button rotates 45° when add sheet open.
- `add.tsx` presented as transparent modal → two big glass options (Card / Document) spring up.

### 8.4 Home

- Header: greeting by time of day, search icon, notifications/reminders bell (dot when due soon).
- **Summary glass card**: total credit limit, total outstanding, utilization ring (Skia arc, animates on mount).
- **Upcoming** (horizontal): next bill dues with days-left pill (color by urgency).
- **Expiring soon**: cards + documents expiring within 60 days.
- **Pinned / favorites** grid.
- Pull-to-refresh not needed (local); sections enter with stagger.

### 8.5 Cards — stack (core interaction)

Implements the approved prototype (v2).

- `progress` shared value; card `d = index - progress`.
- `layout(d)` worklet:
  - `d ≥ 1` → **bottom stack**: `y = BOT + min(d-1, 3) * BSTEP`, zIndex increases with d (Wallet-style strips showing issuer + network).
  - `0 ≤ d < 1` → rising into center; behind next strip until ~45% then in front.
  - `-1 < d < 0` → leaving to top, small arc lift (`-sin(t·π)·10`), dimming to 0.9.
  - `d ≤ -1` → **top stack**: same size, `y = TOP - min(k, 3.5) * TSTEP`, newest in front, dimmer further back, fade after 4.
  - Dimming via black overlay opacity (cheaper than filters).
- Gesture: `Gesture.Pan().activeOffsetY([-8, 8])`; `onUpdate` → `progress = start - dy / DRAG_DISTANCE` with rubber-band at edges; `onEnd` → `target = round(progress - velocityY/DRAG * 0.14)`, clamp, `withSpring(target, {...spring.stack, velocity})`.
- `useAnimatedReaction` on `Math.round(progress)` → `runOnJS(haptics.selection)` + update focused index (drives action row + background tint).
- Tap strip → animate to that index. Tap focused card → open detail sheet.
- **Background tint** subtly cross-fades to focused card theme color.
- **Focused card only** renders full Skia (shine + tilt); stacked cards render lightweight static `CardFace` (perf).
- Long-press (v1.1): reorder mode.
- Below the stack: **Action row** — Reveal, Card limit, Freeze, Settings (round glass buttons, from reference) + "Card details" pill button.
- Empty state: ghost card outline pulsing + "Add your first card".

### 8.6 Card visual (`CardFace` / `CardBack`)

- Skia canvas: theme linear gradient → radial soft highlight → noise texture (4% opacity) → specular shine band whose offset follows `DeviceMotion` rotation (`useTilt` shared values, low-pass filtered).
- Content: issuer, network logo (SVG), chip, contactless icon, masked number `•••• 4125`, holder, expiry.
- Card tilt: `rotateX/rotateY` ±6° with perspective from gyro; disabled on reduced motion.
- **Flip** (`CardFlip`): `rotateY` 0→180 with `backfaceVisibility: hidden`; back shows magnetic stripe, masked CVV, signature strip.

### 8.7 Card detail sheet (`cards/[id]`)

Matches reference screen 3.

- Custom `Sheet` over blurred, scaled-down (0.94) cards screen.
- Sections: Available balance + mini card, **Limit** (striped Skia bar with animated fill + % bubble), **Card information** (name, number, CVV, EXP as `CopyField`s), billing (statement/due day, reminders toggle), notes.
- `RevealField`: tap eye → biometric (if setting) → number morphs digit-by-digit from `•` (staggered).
- **Share card details**: pick fields (checkbox list, CVV unchecked by default + warning) → formatted text → `Share.share`.
- Actions: Edit, Freeze toggle, Delete (confirm dialog; slide-away animation).

### 8.8 Add / edit card

- Top: **live card preview** updates as you type; network logo animates in when detected; focusing CVV flips card to back.
- Fields: number (auto-format by network: 4-4-4-4 / Amex 4-6-5), expiry (MM/YY mask), holder, CVV (optional), issuer (autocomplete from `constants/banks.ts`), nickname, kind, limit, outstanding, statement day, due day, currency.
- Validation (zod): Luhn, expiry not in past (warn only), day ranges.
- Theme picker: horizontal snap carousel of theme swatches; default suggested from issuer.
- **Scan** (`cards/scan`): camera with card-shaped overlay → capture → ML Kit OCR → `parseCard()` (PAN regex + Luhn, `MM/YY`, uppercase name line heuristics) → prefill → user confirms. Image discarded immediately (never stored).
- Save → success haptic → navigate back, new card animates into stack.

**Network detection (`utils/cardNetwork.ts`)**: Visa `4`; Mastercard `51–55`, `2221–2720`; Amex `34, 37`; RuPay `60, 65, 81, 82, 508, 353, 356`; Discover `6011, 644–649, 65`; Diners `36, 38, 300–305`; JCB `3528–3589`; Maestro `50, 56–69`. Ambiguous prefixes (e.g. `65` RuPay vs Discover) → default by locale (IN → RuPay), user can override.

### 8.9 Documents

- **Registry** (`constants/documentTypes.ts`): per type → label, icon, accent, fields spec, zod schema, number mask/validator, has front/back, expiry required.
  - Aadhaar (12 digits, **Verhoeff** check, masked `XXXX XXXX 1234`), PAN (`[A-Z]{5}[0-9]{4}[A-Z]`), Passport (`[A-Z][0-9]{7}`, expiry), Driving Licence (state code format, expiry), Voter ID (`[A-Z]{3}[0-9]{7}`), Vehicle RC, Insurance (policy no., insurer, premium due), Custom (free fields).
- **List**: category chips (animated underline), 2-column grid of `DocumentTile` (decrypted thumbnail, type icon, expiry badge). Layout animation on filter.
- **Add**: choose type → fields form → attach files: **Scan** (document scanner, multi-page), **Photo library**, **PDF/File** (document picker). Each file → resize (max 2400px, JPEG 0.85) → thumbnail (400px) → encrypt both → store.
- **Detail**: image carousel (front/back flip gesture), fields with copy, expiry badge + reminder toggle, notes.
- **Viewer**: full-screen pinch-zoom / pan (Gesture Handler), double-tap zoom; PDF via `react-native-pdf` from temp decrypted file.
- **Share**: explicit confirm ("This will share an unencrypted copy") → temp file → `expo-sharing` → delete temp.

### 8.10 Search

- Modal with auto-focused field, results grouped (Cards / Documents), highlighted match.
- v1: SQL `LIKE` on issuer, nickname, last4, title, type, number (last 4 only for docs). v1.1: SQLite FTS5.
- Recent searches in MMKV (text only, no numbers).

### 8.11 Reminders & notifications

- Types: bill due (monthly, `lead_days` before `due_day`), card expiry (1st of expiry month −30d), document expiry (−90/−30/−7 days).
- `services/notifications/scheduler.ts`: `rescheduleFor(entity)` on every create/update/delete; full `rescheduleAll()` on app start (idempotent, cancels stale ids).
- Notification content never contains numbers — only "HDFC Regalia bill due in 3 days".
- Android channels: `reminders` (default importance). Tapping notification deep-links (after unlock) to entity.
- `reminders.tsx`: timeline list of upcoming reminders, toggle each.

### 8.12 Settings

- **Security**: biometrics toggle, change PIN, auto-lock timeout, reveal requires auth, clipboard clear timeout, block screenshots, wipe after 10 fails, **Wipe all data** (type "DELETE" to confirm).
- **Appearance**: system / light / dark, haptics on/off, reduce motion override, default card theme.
- **Notifications**: default lead days, enable categories.
- **Backup**: export (passphrase ×2 → progress → share sheet), import (pick file → passphrase → preview → merge/replace), last backup date + reminder nudge after 30 days.
- **About**: version, privacy statement ("nothing leaves your device"), licenses.

---

## 9. Animation catalogue

| Where            | Effect                                                       | How                                    |
| ---------------- | ------------------------------------------------------------ | -------------------------------------- |
| App launch       | Splash → logo scale + fade into lock                         | `expo-splash-screen` + Reanimated      |
| Onboarding       | Floating card bob + tilt, segmented progress, staggered text | Skia + `withRepeat`, layout animations |
| PIN              | Dot fill pop, error shake, success ripple                    | `withSequence` springs                 |
| Unlock           | Content scales 0.96→1 + fades in                             | protected group enter                  |
| Tab bar          | Icon morph, center "+" rotate, press scale                   | shared values                          |
| Card stack       | Vertical stack scroll, arc lift, dimming, haptic ticks       | Pan + `withSpring` (8.5)               |
| Card             | Gyro tilt + moving shine                                     | `DeviceMotion` + Skia                  |
| Card flip        | 3D rotateY                                                   | `CardFlip`                             |
| Detail sheet     | Background scale 0.94 + blur, sheet spring, drag-dismiss     | custom `Sheet`                         |
| Reveal           | Digits morph from dots one by one                            | staggered per-char                     |
| Copy             | Icon → check morph + toast countdown                         | layout animation                       |
| Limit bar        | Striped fill grows to %, bubble follows                      | Skia + `withTiming`                    |
| Utilization ring | Arc sweep on mount                                           | Skia path `end`                        |
| Lists            | Staggered enter, smooth reorder/remove                       | `LinearTransition`, `FadeOut`          |
| Add card         | Network logo pop, flip on CVV focus, theme cross-fade        | springs                                |
| Delete           | Card slides away + stack closes gap                          | layout + spring                        |
| Empty states     | Gentle pulse / float                                         | `withRepeat`                           |

All pressables: scale 0.97 + light haptic. Reduced motion → opacity-only variants.

---

## 10. Build phases

Each phase ends with: runs on Android device + iOS dev build, lint + typecheck + tests green.

### Phase 0 — Scaffold

- [x] `git init`, `.gitignore` (incl. `ios/`, `android/`), `.editorconfig`
- [x] `create-expo-app` (TypeScript, expo-router) → move to `src/app`
- [x] `app.config.js` with variants, `eas.json`, TS strict + `@/` alias
- [x] ESLint + Prettier + import-boundary rules; Jest (`jest-expo`) sanity test
- [x] Install core native deps; `npx expo prebuild --clean`; Android dev build verified on device (Motorola Edge 60 Fusion, all native diagnostics pass)
- [ ] EAS iOS dev build (needs `eas login` + `eas init`)
- [x] Folder skeleton (`.gitkeep` placeholders; barrels added as modules land)
- [ ] Optional: `codegraph init -i`
- **Done when:** blank app with typed routes runs on both platforms from dev client.

### Phase 1 — Design system

- [x] Tokens (color light/dark, spacing, radius, typography, shadow, motion, card themes)
- [x] ThemeProvider + `useTheme`, Manrope (runtime-loaded via `@expo-google-fonts/manrope`, splash held until ready)
- [x] Primitives: Screen, Text, Button, IconButton, GlassSurface, TextField, Chip, Switch, Divider, Skeleton, Toast, ProgressBar, Sheet
- [x] Hidden dev route `/dev/playground` showcasing every primitive in both themes
- **Done when:** playground looks right in light + dark, all presses animate + haptic.

### Phase 2 — Security core + data layer

- [x] `services/crypto` (random, scrypt KDF, AES-GCM encrypt/decrypt) + unit tests (round-trip, tamper detection)
- [x] `services/auth` (DEK generation, PIN wrap/unwrap, biometric store/retrieve, back-off)
- [x] `services/db` (SQLCipher open with key, drizzle schema, migrations)
- [x] Repositories: cards, documents, files, reminders, tags
- [x] `encryptedFileStore` (write/read/delete, temp sweep)
- [x] `sessionStore`, auto-lock hook, PrivacyShield, screen-capture helper, secureCopy
- **Done when:** unit tests pass; manual check that `vault.db` is unreadable without key. ✅ 47 unit tests (crypto, vault, lockout, repositories on real SQLite) + on-device security diagnostics (SQLCipher file has no plaintext, wrong key rejected, scrypt ≈ 200 ms on Moto Edge 60 Fusion).

### Phase 3 — Onboarding, lock, shell

- [x] Onboarding slides + create PIN + biometrics setup
- [x] Lock screen + PinPad
- [x] `Stack.Protected` routing, custom tab bar, add modal
- [x] Home screen with empty states (real data later)
- **Done when:** fresh install → onboard → lock/unlock → tabs; auto-lock + app-switcher shield work. ✅ Verified on device: onboarding → PIN (mismatch + match) → biometrics step → Home → Lock now → wrong/right PIN → Forgot PIN erase → back to onboarding. Also: Settings (lock now, biometric toggle, auto-lock, screenshots, theme, haptics) added early.

### Phase 4 — Cards

- [x] Card utils (Luhn, network detect, masks, formatters) + tests
- [x] CardFace / CardBack / CardFlip / CardShine + `useTilt`
- [x] CardStack (prototype v2 in Reanimated): contextual header, swipe-left action tray, swipe-right / header tap for details, tap-to-reveal on the card face, faded wallet pocket, empty state
- [x] Add / edit card form with live preview + theme picker
- [x] Detail sheet: balance, limit bar, reveal, copy, share, freeze, delete
- [x] Home summary + utilization wired to real data
- [x] Tab bar with domed border around the add button
- **Done when:** full CRUD, stack at 60/120 fps with 15+ cards on mid-range Android. ✅ CRUD, reveal with fingerprint, tray and swipe-to-details verified on device. ⏳ 15+ card perf check moves to Phase 8.

### Phase 5 — Documents

- [x] Document type registry + validators (Verhoeff, PAN, passport…) + tests
- [x] Capture: scanner, image picker, PDF picker → resize → thumb → encrypt (auto-lock grace while a system picker is open)
- [x] List (chips + grid), add/edit, detail, viewer (image zoom + PDF)
- [x] Share with temp file lifecycle
- **Done when:** documents CRUD; no plaintext images in any cache folder (verified via device file browser). ✅ Scan → save → detail → zoom viewer → edit → share verified on device; scanner/manipulator/share plaintext gone from cache after use. ⏳ PDF import + viewer and photo-library import still to try on device.

### Phase 6 — Reminders, search, settings, backup

- [x] Notification scheduler + reminders screen + deep links
- [x] Search modal
- [x] Settings: change PIN, reveal/clipboard/auto-lock, erase after 10 wrong PINs, reminder prefs, backup (default card theme + reduce-motion override moved to Phase 8)
- [x] Backup export (save to folder / share) / import (merge + replace) + tests for format round-trip
- [x] Wipe all data
- **Done when:** v1 feature-complete. ✅ Settings, reminders list, search and encrypted backup export verified on device. ⏳ Folder save + restore, notification delivery, change PIN and erase options still to try on device.

### Phase 7 — Card OCR scan

- [x] Camera screen with overlay, OCR, `parseCard` + tests with sample OCR strings
  - OCR via local Expo module `modules/card-ocr` (ML Kit bundled model on Android, Vision on iOS) — the community ML Kit wrapper is legacy-bridge only
  - Scan result handed to the add form in memory (`cardScanStore`), never via route params; photo deleted right after OCR
- **Done when:** common Indian cards scan with correct PAN + expiry most of the time; fallback manual always available.

### Phase 8 — Polish & release candidate

- [ ] Animation pass (catalogue §9) — needs design sign-off
- [x] Reduced-motion variants (`useReducedMotion` on every looping/tilt animation; Reanimated respects the system setting)
- [x] Accessibility: every pressable / switch / icon button labelled; text scaling capped at 1.3×
- [ ] Contrast: `inkSubtle` on the light canvas is below 4.5:1 — needs design sign-off
- [x] Performance pass — card stack rebuilt (pure per-frame poses from `from`/`to`/`t`, list-order layering instead of animated zIndex, windowed mounting, React work only at move start/end, momentum flicks, tap lock); Reanimated `ANDROID/IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` on. Tested with 50–100 cards + 50 documents via Diagnostics → test data. ⏳ Confirm on a release build.
- [x] Dark theme: neutral black + frosted glass, silver-white accent; "Glass" card look; visible off-switch track
- [x] Settings reorganised (grouped rows + choice sheets, reminders sheet, card-look sheet with preview); scoped search on Cards and Docs tabs; default card look setting
- [x] App icon, splash, adaptive icon: icon from the wallet artwork (`assets/brand/icon-artwork.png` → `scripts/generate-brand-assets.js`: full-bleed icon, adaptive foreground in the safe zone, themed monochrome, favicon); animated Lottie splash drawn from the icon (`scripts/generate-splash-lottie.js` → `assets/splash.json`: wallet opens, cards rise in, keyhole clicks) over a blank native splash of the same colour, still frame with reduced motion
- [ ] Store screenshots
- [ ] Maestro flows: onboarding, add card, reveal+copy, add document, lock/unlock, backup/restore
- [x] Security checklist review (§11)
- **Done when:** preview builds on both stores' internal tracks.

### Phase 9 — Beyond cards (post-v1 roadmap: A → B → C → D → E → F → H → G)

- [x] A — Home revamp: summary ring, quick actions, cards row, needs-attention list, document type tiles
- [x] B — Debit cards + PINs: "What are you adding?" step; card PIN (debit: ATM PIN) and linked bank account; bank accounts (number, IFSC, branch, UPI, customer / net-banking ID, MPIN, UPI PIN) with list, detail, edit, Home section, search; PINs need biometrics on every reveal/copy (`confirmEveryTime`), never in lists or search; backup format v2 (reads v1)
- [x] C — Password manager: logins (site, address, username, password, category, hidden notes) with list + filters, detail, edit, Home section, add-sheet option, scoped search; generator (CSPRNG, no look-alikes, length 12–32, numbers/symbols); strength meter; weak / reused / over-a-year flags computed in the repository; biometrics on every reveal, copy and edit; backup format v3
- [x] D — Card extras: benefits per card (category, merchant, value-back %) with a "Which card?" ranking screen and Home chips; spend targets with progress, purchase logging, new-year reset and a reminder 30 days before the renewal month; lost-card kit (bank helplines checked Oct 2026 for 18 issuers, own number per card, freeze, 1930 + cybercrime.gov.in, replacement); backup format v4
- [x] E — Real card looks: 303-card catalog from credit_cards_india (MIT) for a searchable "Card name" field (free text allowed); 59 product looks + 16 debit looks recreated from the issuers' card images, 25 bank-colour looks, 10 plain defaults; detection by bank + card name + scan text; Settings → Match card looks; dev gallery (Settings → Developer → Card looks).
- [x] F — Document bundles (KYC / visa / travel / vehicle / rental presets that pick one person's documents, shared as one A4 PDF with card fronts and backs paired, built on-device with pdf-lib); masked sharing (on-device OCR word boxes find the number and black out all but its last 4, incl. Aadhaar / VID groups, plus hand-drawn boxes; pixels are painted over, not overlaid; optional red "For KYC only · date" line across every page; photo or PDF); renewal checklists for passport, licence, RC, insurance (and a generic one) that open inside each renewal window, tick off, link to documents already in the vault and reset when the expiry changes; backup format v5
- [x] H — Tidy up (Home banner + Settings → Data): the same card (last 4 + expiry + network), document (type + number), bank account (bank + last 4) or login (site + username) saved twice; cards expired over a month; expired documents a newer one for the same person replaces; documents with no scan. Delete with a confirming second tap, add a scan, or ignore (remembered in tidy_dismissals, migration 0005, backup v6) with a way to bring ignored ones back
- [x] G — Family profiles: people (Me + family with relation and badge colour; removing someone hands their things back to Me); every card, document, bank account and login has an owner (migration 0006, backup v7, older backups go to Me); switcher on Home, Cards and Docs that filters everything incl. credit summary, bills and Tidy up; "Whose is this?" in every form, following the printed name on new items; Sort by name groups existing items by the name on them ("PRIYA S NAIR" = "Priya Nair"); owner badges in the Everyone view; reminders say whose ("Priya's HDFC bill…")

---

## 11. Security checklist (verify before release)

- [x] `vault.db` opens only with key — file header on device is random bytes, not `SQLite format 3`
- [x] No plaintext files under `documentDirectory` / `cacheDirectory` — only encrypted blobs + a 187-byte dev-launcher PNG; capture/temp folders purged on lock and start
- [x] `expo-image` never disk-caches decrypted content (every decrypted `<Image>` uses `cachePolicy="none"`)
- [x] Keychain items `WHEN_UNLOCKED_THIS_DEVICE_ONLY`; install guard wipes stale keys
- [x] `android:allowBackup=false` (generated manifest); iOS `NSFileProtectionComplete` entitlement
- [x] App-switcher snapshot: FLAG_SECURE (Android, on by default outside dev builds) / PrivacyShield (iOS)
- [x] Screenshots blocked app-wide via the Block screenshots setting
- [x] Clipboard cleared after timeout and on lock; copies marked sensitive (Android) / local-only + expiring (iOS) via `modules/secure-clipboard`
- [x] No sensitive values in logs (no console calls), notifications (tested), search history (digits never stored)
- [x] PIN back-off enforced across app restarts (attempt state in SecureStore; unit-tested)
- [x] Backup file undecryptable without passphrase; tamper → import fails cleanly (unit-tested)

---

## 12. Parked nice-to-haves (decide after v1)

| #   | Feature                                                                   | Effort   |
| --- | ------------------------------------------------------------------------- | -------- |
| A   | Bank accounts & UPI IDs (acc no., IFSC, UPI, copy/share)                  | Low      |
| B   | Loyalty / membership cards with barcode/QR full-screen + brightness boost | Low–Med  |
| C   | Card benefits + "which card to use" recommender by category               | Med      |
| D   | Manual spend log + charts                                                 | Med      |
| E   | Encrypted Google Drive / iCloud auto-backup                               | Med–High |
| F   | Home-screen widget (dues only)                                            | High     |
| G   | Decoy PIN → empty vault                                                   | Low      |
| H   | Emergency info card                                                       | Low      |
| I   | Subscription tracker (which card pays what, renewal alerts)               | Med      |
| J   | Document scan → searchable PDF                                            | Med      |
| K   | Secure notes                                                              | Low      |

The data model leaves room: new entity tables + `entity_type` on reminders/tags cover A, B, H, I, K without migrations to existing tables.

---

## 13. Risks & mitigations

| Risk                                                       | Mitigation                                                                   |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Reanimated 4 / Skia compatibility with a lib               | Pin versions via `npx expo install`; check before adding deps                |
| Skia cost with many cards                                  | Skia only on focused card; static faces for stacked ones                     |
| Biometric key invalidated when user adds a new fingerprint | Catch error → fall back to PIN → re-store bio DEK                            |
| User forgets PIN                                           | No recovery by design (offline). Clear warning at onboarding + backup nudges |
| OCR accuracy                                               | Always editable prefill; never auto-save                                     |
| iOS builds from Windows                                    | EAS Build dev profile; test on physical device                               |
| Large backups (many images)                                | Chunked export in v1.1 if JSON bundle gets > ~200 MB                         |
