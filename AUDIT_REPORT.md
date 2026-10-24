# Vaultlet: Security, Architecture and Performance Audit

- **Audit date:** 2026-10-23
- **Commit audited:** `cbdc898` on `main` (working tree clean)
- **Scope:** the whole repository, with targeted reads of `node_modules` and the generated `android/` folder where a finding depended on them.
- **Method:** static review of the source, tracing each data flow end to end, safe local proof-of-concept tests (run against the real source with mocks, outside the repo), and the repo's own automated checks.
- **Not done:** no application code was changed, no dependencies were changed, and no device or network testing was performed.

> **Verification addendum (2026-10-24):** see [AUDIT_VERIFICATION.md](AUDIT_VERIFICATION.md).
> - VLT-02, VLT-03 and VLT-08 were reproduced at `cbdc898` and are fixed in the uncommitted working tree.
> - VLT-03 is raised to **High**: a later PIN change silently puts an all-zero key into the open session.
> - VLT-01 was measured end to end: about 3.2 h for the full PIN space, about 1.6 h on average (this replaces the 1.5 h estimate below).
> - A new **Medium** finding, VLT-02b, covers identity-document scans that can be viewed and shared with no step-up.

---

## 1. Executive summary

Vaultlet's cryptographic core is well built, and the code is clean and consistent with its own plan:

- One random 256-bit data encryption key (DEK) protects everything.
- The database is encrypted with SQLCipher using a raw key.
- Every document blob is sealed with AES-256-GCM, using a fresh IV and associated data that binds it to its record.
- Backup files are authenticated, including their header.
- Masking for shared images paints over the pixels and re-encodes the image.
- The JavaScript code contains no logging or analytics.

The confirmed problems are in the layers around that core, and several of them break the product's stated guarantees.

1. **The 6-digit PIN is the only thing protecting the wrapped DEK against offline guessing** (VLT-01, High). The PIN key-encryption key is derived only from `scrypt(PIN)`. Nothing ties guessing to the device's hardware, and the PIN has only 10⁶ possible values. On this audit machine (14 cores) one guess took **74 ms**, so trying every PIN takes about **1.5 hours**. This applies to anyone who can extract the app's Keystore/Keychain items (a rooted phone or a forensic tool).
2. **Anyone holding the unlocked app can export the entire vault without re-authenticating** (VLT-02, High). The export includes card PINs, MPIN/UPI PINs and passwords. In the app's normal screens those fields require biometrics *every time*. The export goes to a file protected by a passphrase the person exporting chooses, and can be sent through the share sheet.
3. **Changing the PIN can permanently destroy the PIN unlock path** (VLT-03, Medium). This is confirmed by a proof of concept. If the vault locks during the key derivation, the code seals an **all-zero key** under the new PIN. Separately, the three keychain writes are not atomic, so a crash between them leaves no PIN that works.
4. **Brute-force protection relies on the wall clock** (VLT-04, Medium, confirmed by PoC). Moving the phone's date forward skips every back-off period. There is also no list of banned trivial PINs.
5. **The backup passphrase gate accepts `password` and `12345678`** (VLT-05, Medium, confirmed by PoC). This matters most for the file the app tells users to put in cloud storage.
6. **Restore is not crash-safe** (VLT-08, Medium). A "Replace" restore commits the database first, then deletes every blob, then writes the new ones. An interruption loses documents.

**Release recommendation:** do **not** ship to production until VLT-02, VLT-03 and VLT-08 are fixed and VLT-01, VLT-04, VLT-05, VLT-06 and VLT-07 are fixed or explicitly accepted.

**iOS has never been built or tested** (PLAN Phase 0: the "EAS iOS dev build" item is unchecked). Every iOS-specific claim in this report is therefore unverified, and an iOS release is blocked until it has been checked.

### Findings summary

| ID | Severity | Title | Confidence | Status | Affected modules |
|---|---|---|---|---|---|
| VLT-01 | High | 6-digit PIN wrap can be brute-forced offline in about 1.5 hours | High | Confirmed (design + measured cost) | `services/auth/vault.ts`, `services/crypto/kdf.ts` |
| VLT-02 | High | Full-vault backup export needs no step-up authentication | High | Confirmed | `app/(app)/settings/backup.tsx`, `hooks/useBackup.ts`, `services/backup` |
| VLT-03 | Medium | `changePin` can seal a zeroed DEK or leave mismatched keychain items | High | Confirmed (PoC) | `services/auth/vault.ts`, `services/crypto/keys.ts` |
| VLT-04 | Medium | PIN back-off bypassed by changing the device clock; trivial PINs allowed | High | Confirmed (PoC) | `services/auth/lockout.ts`, `services/auth/vault.ts` |
| VLT-05 | Medium | Backup passphrase policy accepts trivially guessable passphrases | High | Confirmed (PoC) | `utils/passphrase.ts`, `settings/backup.tsx`, `backup/format.ts` |
| VLT-06 | Medium | Security settings and destructive actions lack step-up auth; reveal gate fails open | High | Confirmed | `(tabs)/settings.tsx`, `hooks/useCards.ts`, `hooks/useConfirmIdentity.ts` |
| VLT-07 | Medium | Android clipboard auto-clear probably fails once the app is backgrounded | Medium | Probable | `services/clipboard/secureCopy.ts`, `modules/secure-clipboard` |
| VLT-08 | Medium | Restore is not atomic across the database and the files | High | Confirmed (code) | `services/backup/bundle.ts`, `services/backup/index.ts` |
| PERF-01 | Medium | Backup and restore run entirely in memory on the JS thread | Medium | Probable | `services/backup/*` |
| VLT-09 | Low | Auto-lock fires only on return to the foreground; DEK stays in memory while backgrounded; 10-minute grace period | High | Confirmed | `hooks/useAutoLock.ts`, `services/externalActivity.ts` |
| VLT-10 | Low | Stored PDFs are shared unmasked, with a removable vector watermark and their original metadata | High | Confirmed (disclosed in UI) | `services/documents/sharing.ts` |
| VLT-11 | Low | App variant falls back to `development` (dev routes on, screenshots allowed) | High | Confirmed | `app.config.js`, `constants/config.ts` |
| VLT-12 | Low | Plaintext metadata outside the vault (MMKV recent searches, stored notifications) | High | Confirmed | `stores/settingsStore.ts`, `services/notifications/scheduler.ts` |
| VLT-13 | Low | `INTERNET` permission plus Firebase/ML Kit/GMS components conflict with the "zero remote calls" claim | Medium | Unverified traffic | `app.config.js`, `modules/card-ocr`, `expo-notifications` |
| VLT-14 | Low | Full document numbers are loaded into list queries and the cache | High | Confirmed | `services/repositories/documentRepository.ts` |
| VLT-15 | Low | iOS app-switcher shield is a JS overlay that may miss the snapshot | Low | Unverified | `components/security/PrivacyShield.tsx` |
| VLT-16 | Low | Fragile key-loss paths: biometric invalidation detected by error text; install guard wipes keys | Medium | Probable | `services/auth/vault.ts`, `services/auth/installGuard.ts` |
| VLT-17 | Low | Dependency advisories; unmaintained `pdf-lib`; untrusted PDF parsing | Medium | Confirmed (npm audit) | `package.json` |
| PERF-02 | Low | Synchronous full-table reloads at unlock and after mutations; full notification resync | Medium | Theoretical | `hooks/useVaultPrime.ts`, `services/notifications/scheduler.ts` |
| PERF-03 | Low | Non-virtualised lists; FlashList installed but unused | High | Confirmed | `app/(app)/logins/index.tsx`, others |
| PERF-04 | Low | Decrypted images held as base64 strings in the React Query cache | High | Confirmed | `hooks/useDocuments.ts`, `services/documents/documentFiles.ts` |
| VLT-18 | Info | Family profiles are an organisational grouping, not a security boundary | High | Confirmed | `services/repositories/profileRepository.ts` |
| VLT-19 | Info | OS backup and device-to-device handling of ciphertext is not excluded or verified | Low | Unverified | `app.config.js` |

---

## 2. Repository overview and technology stack

**Stack.** Versions are taken from `package.json` and the lockfile, not assumed.

| Area | Technology |
|---|---|
| Framework | Expo SDK `~57.0.26`, React Native `0.86.3`, React `19.2.3`, New Architecture, React Compiler on, Continuous Native Generation (`app.config.js`) |
| Routing | `expo-router ~57.0.24`, with `Stack.Protected` guards |
| Data | `expo-sqlite ~57.0.3` with `useSQLCipher: true` and `enableFTS: true`, `drizzle-orm ^0.45.3`, 7 SQL migrations |
| Crypto | `react-native-quick-crypto ^1.1.7` (AES-256-GCM, scrypt, CSPRNG); `fflate` (gzip) |
| Secrets | `expo-secure-store ~57.0.4`. Android: AES-GCM Keystore key, biometric-bound when `requireAuthentication` is set. iOS: Keychain with `.biometryCurrentSet` |
| Preferences | `react-native-mmkv ^4.3.2` (not encrypted) |
| State | `zustand` (session, settings, scan), `@tanstack/react-query` (data) |
| Documents | `expo-image-manipulator`, `react-native-document-scanner-plugin` (ML Kit / GMS on Android), `expo-document-picker`, `react-native-pdf` + `react-native-blob-util`, `pdf-lib 1.17.1`, Skia for redaction |
| Local native modules | `modules/card-ocr` (ML Kit text-recognition 16.0.1 bundled / Vision), `modules/secure-clipboard` |
| Tooling | TypeScript `~6.0.3` strict, ESLint (with layer-boundary rules), Prettier, Jest 29 + `jest-expo`, `better-sqlite3` for repository tests |

**Layout.** 357 tracked files. `src/app` holds the routes. Logic lives in `src/services` (auth, crypto, db, repositories, storage, backup, documents, notifications, clipboard). `src/hooks` bridges the services to the UI. `src/components` and `src/design-system` are presentational. `ios/` and `android/` are generated and git-ignored. The local `android/` folder (a debug dev-variant build) was inspected only to read the merged manifests.

**Entry points.**
- `expo-router/entry` loads `src/app/_layout.tsx`.
- `SessionManager` bootstraps the vault, auto-lock, screen protection and notification routing.
- `RootNavigator` chooses between onboarding, the lock screen and `(app)` based on `sessionStore.status`.

**CI/CD.** There is no CI configuration (no `.github/`), and `e2e/` is an empty placeholder.

### Files inspected vs. excluded

| Path | Treatment | Reason |
|---|---|---|
| `src/services/**`, `src/hooks/**`, `src/stores/**`, `modules/**`, `app.config.js`, `eas.json`, security-relevant routes (`_layout`, `lock`, `settings`, `settings/backup`, `documents/[id]/share`, edit screens), `jest/` | Read fully, or the relevant sections | Security-sensitive |
| `src/components/**`, `src/design-system/**`, most presentational routes | Targeted grep and selective reads (secret call sites, `Share`, `Linking`, screen protection, lists) | Presentational; not read line by line |
| `src/constants/*` catalogs, `assets/`, migration `meta/*.json` | Skimmed / sizes only | Static data |
| `scripts/*.js` | Grepped for network and exec use | Build-time generators |
| `node_modules` | Only `expo-secure-store` (Android/iOS key specs), `expo-notifications` storage, FileProvider path XMLs | Dependency internals beyond these are out of scope |
| `android/` | Only the generated and merged manifests (debug, dev variant) | No release build was available |
| `ios/` | Not present | Never generated, so **all iOS behaviour is unverified** |

---

## 3. Architecture diagram

```mermaid
flowchart TB
  subgraph UI["Presentation (src/app, components, design-system)"]
    Routes["Routes: lock, onboarding, (app)/*"]
    Comps["Components (no service imports - ESLint)"]
  end
  subgraph Hooks["Application layer (src/hooks)"]
    useVault & useAutoLock & useCards & useBackup & useDocumentSharing & useSecureCopy
  end
  subgraph Stores["State"]
    Session["sessionStore (memory)"]
    Settings["settingsStore (MMKV, plaintext)"]
    RQ["React Query cache (memory)"]
  end
  subgraph Services["Services (UI-free)"]
    VS["vaultSession"]
    Auth["auth: vault, lockout, biometrics, secureKeys, installGuard"]
    Crypto["crypto: aes, kdf, keys (session DEK), random"]
    DB["db/client (SQLCipher) + drizzle schema"]
    Repo["repositories/*"]
    EFS["storage/encryptedFileStore"]
    Tmp["storage/tempFiles (plaintext, cache dir)"]
    Backup["backup: bundle, format, index"]
    Docs["documents: capture, documentFiles, sharing"]
    Notif["notifications/scheduler"]
    Clip["clipboard/secureCopy"]
  end
  subgraph Native["Native / OS"]
    SS["SecureStore (Keystore / Keychain)"]
    SQL["vaultlet.db (SQLCipher)"]
    Blobs["documents/vault/*.bin"]
    OS["Share sheet, SAF, pickers, scanner (GMS), ML Kit / Vision OCR, notifications, clipboard"]
  end
  Routes --> Hooks --> Services
  Comps --> Hooks
  Hooks --> Stores
  VS --> Auth --> Crypto
  Auth --> SS
  VS --> DB --> SQL
  Repo --> DB
  EFS --> Crypto
  EFS --> Blobs
  Docs --> EFS & Tmp & OS
  Backup --> Repo & EFS & Tmp & OS
  Notif --> Repo & OS
  Clip --> OS
```

**External services.** The JavaScript code makes no `fetch` calls. The native layer can reach outside the device (VLT-13):
- `INTERNET` permission
- Firebase Messaging receiver (from `expo-notifications`)
- ML Kit components
- the GMS document scanner, which runs inside Google Play services
- `Linking.openURL` for login sites, tel: links and `cybercrime.gov.in`

**Highest-risk modules:** `services/auth/vault.ts`, `services/backup/*`, `services/documents/sharing.ts`, `services/clipboard/secureCopy.ts`, `app/(app)/settings/backup.tsx`, `app/(app)/(tabs)/settings.tsx`.

---

## 4. Sensitive-data inventory and data flow

| Asset | Where it lives at rest | Where it lives in memory | Ways it leaves |
|---|---|---|---|
| DEK (32 B) | SecureStore: PIN-wrapped (`vaultlet.v1.dek.pin`) and raw behind biometrics (`vaultlet.v1.dek.bio`) | `crypto/keys.ts` `sessionDek` (live buffer returned to callers) | Never directly |
| PIN | Not stored (the wrong-PIN check is the GCM tag) | `usePinEntry` state, scrypt input | — |
| PAN, CVV, card PIN | `cards` table (SQLCipher) | On reveal only, in component state; re-masked after 20 s | Copy, `Share.share` text, **backup** |
| Account no., customer/net-banking ID, MPIN, UPI PIN | `bank_accounts` | On reveal | Copy, share (no PINs), **backup** |
| Passwords, login notes | `logins` | On reveal; `health()` reads every password | Copy, **backup** |
| ID numbers (Aadhaar/PAN/passport…) | `documents.number` | **The whole list, in the React Query cache** (VLT-14) | Copy, share, backup |
| Document images/PDFs | `vault/<uuid>.bin` (+ `.thumb.bin`), AES-GCM | Base64 data URIs in React Query (PERF-04); plaintext temp files for the PDF viewer, OCR and sharing | Share sheet (plaintext), backup |
| Backup | User-chosen folder / share target | Whole bundle as JSON and base64 | User-chosen destination |
| Metadata (names, banks, family names, document types) | DB; **plus** MMKV recent searches and the expo-notifications SharedPreferences store (VLT-12) | — | OS notifications |

```mermaid
flowchart LR
  In["User input / scan / picker / backup file"] -->|plaintext| Mem["JS heap"]
  Cap["Camera / scanner / picker cache files (plaintext)"] -->|re-encode, then delete| Mem
  Mem -->|"seal(DEK)"| Blob["vault/*.bin"]
  Mem -->|SQLCipher| DB["vaultlet.db"]
  DB -->|"list() summaries + full doc numbers"| RQ["React Query cache"]
  Blob -->|"open(DEK)"| RQ
  Blob -->|"open(DEK)"| Tmp["cache/vaultlet-tmp (plaintext)"]
  Tmp --> PDF["react-native-pdf / OCR / share sheet"]
  DB -->|"getSecret after (optional) biometric"| Reveal["Screen / clipboard / Share.share"]
  DB & Blob -->|"collectBundle: NO step-up auth"| Bk["gzip, then AES-GCM(scrypt(passphrase))"] --> Out["Folder / share target"]
```

**Encrypt and decrypt points:**
- `aes.ts` `seal`/`open`
- `encryptedFileStore.ts` lines 35–64
- `db/client.ts` line 32 (`PRAGMA key`)
- `backup/format.ts` lines 100–140
- `auth/vault.ts` lines 89–116 (DEK wrap/unwrap)

---

## 5. Threat model and trust boundaries

**Assets:** the DEK; card, bank and login secrets; identity documents; backups; vault availability.

**Trust boundaries:**
1. The app process and the OS secure storage
2. The app sandbox and other apps (share sheet, clipboard, FileProviders, notifications)
3. The device and external storage/cloud (backups, shared files)
4. The JS heap and native libraries (PDF, Skia, ML Kit)
5. The locked and unlocked session

| Attacker | Capability | Relevant findings | What the app can do / residual risk |
|---|---|---|---|
| A1: holds the unlocked phone while the **app is unlocked** | UI access within the auto-lock window | VLT-02, VLT-06, VLT-09 | Step-up auth for export and settings. Residual: anything visible on screen |
| A2: holds the unlocked phone, **app locked** | Can try PINs and change the system clock | VLT-04 | Monotonic or keystore-backed throttling; PIN blocklist |
| A3: knows or guesses the PIN | Full unlock | — | By design: the PIN is the key |
| A4: malicious app on the same device | Reads clipboard in the foreground; receives shares | VLT-07, VLT-10 | Clear the clipboard reliably; warn on share |
| A5: rooted device / forensic extraction (after first unlock) | Uses the app's Keystore keys, reads the sandbox, dumps memory | VLT-01, VLT-09, VLT-12 | Hardware-bind the PIN KEK; shorten DEK lifetime. **Root with live-memory access defeats any app-only control** |
| A6: obtains a backup file (cloud, email) | Unlimited offline guessing | VLT-05 | Strong passphrase policy; higher KDF cost |
| A7: persuades the user to import a crafted backup | Supplies the file and its passphrase | VLT-08, PERF-01 | Zod validation and bounded KDF params are present (good); memory caps |
| A8: recipient of a shared document | Reads exported files | VLT-10 | Redaction for images is real; PDFs are not redacted |
| A9: compromised dependency | Code execution in the app | VLT-17 | Pinning, audits, fewer native deps. **Not preventable at the app level** |

---

## 6. Security findings (ranked)

> Template for each finding: severity · category · confidence · status · files · symbol · current behaviour · problem · scenario · expected vs. actual · impact · remediation · local or architectural · verification · regression tests.
> No CVSS 4.0 scores are given because no environment metrics were measured; MASVS references are to v2 control groups only.

### VLT-01 — 6-digit PIN wrap can be brute-forced offline (High)
- **Category:** Crypto / Auth (MASVS-CRYPTO, MASVS-AUTH) · CWE-916, CWE-521 · **Confidence:** High · **Confirmed** (design and measured cost)
- **Files:** `src/services/auth/vault.ts:89-116` (`wrapDekWithPin`, `unwrapDekWithPin`); `src/services/crypto/kdf.ts:18` (`PIN_KDF_PARAMS` N=2¹⁵, r=8, p=1); `src/services/auth/secureKeys.ts:20-34`
- **Current behaviour:**
  - KEK = scrypt(6-digit PIN, salt), then wrappedDEK = AES-GCM(KEK, DEK).
  - Salt, params and wrappedDEK are stored as ordinary (non-biometric) SecureStore items.
  - On Android these items are encrypted with a Keystore key that requires no user authentication (`AESEncryptor.kt`: `setUserAuthenticationRequired(false)` for non-auth items).
- **Problem:**
  - The PIN space is 10⁶. Once the three items are decrypted (anyone able to run code as the app's UID can do that), the GCM tag works as a perfect guess oracle.
  - The rate limit (VLT-04) only exists inside the app's own UI.
  - There is also no blocklist, so `123456`/`000000` are accepted.
- **Scenario:**
  - A forensic tool, or root on an after-first-unlock device, invokes the app's Keystore key and pulls the three values off the device.
  - Measured on the audit PC: scrypt N=2¹⁵ r=8 took **73.8 ms per guess per core**. Across 14 cores, all 10⁶ PINs take about **1.5 h**. GPU rigs are faster.
- **Expected vs. actual:** Expected: guessing is bound to the hardware or costly per guess. Actual: guessing runs offline on commodity hardware in hours.
- **Impact:** Full confidentiality loss of the vault for attacker A5.
- **Remediation (architectural):**
  1. Bind the KEK to a non-exportable key, so every guess requires the device. For example: `KEK = HKDF(scrypt(PIN) ‖ HMAC_hwKey(salt))`, using an Android Keystore HMAC key (StrongBox where available) or a Secure Enclave P-256 ECDH key on iOS.
  2. Offer and encourage an alphanumeric passphrase, or a PIN longer than 6 digits.
  3. Block trivial PINs.
  4. Raise the scrypt cost if on-device unlock time allows; the PLAN measured about 200 ms on the target device.
- **Verify:** a unit test proves the wrapped DEK cannot be opened with scrypt(PIN) alone. On a device, confirm the hardware key is non-exportable (`KeyInfo.isInsideSecureHardware`).
- **Regression tests:** wrap/unwrap with the hardware-key mock; migrating an existing v1 wrap to v2 on the next successful unlock; blocklist rejection.

### VLT-02 — Full-vault backup export needs no step-up authentication (High)
- **Category:** Auth / Data exfiltration (MASVS-AUTH, MASVS-STORAGE) · CWE-306 · **Confidence:** High · **Confirmed**
- **Files:** `src/app/(app)/settings/backup.tsx:86-104`; `src/hooks/useBackup.ts:39-46`; `src/services/backup/index.ts:61-101`; `src/services/backup/bundle.ts:313-351` (`collectBundle` selects every column of every table, including `cards.pin`, `cvv`, `bank_accounts.mpin`/`upi_pin`, `logins.password`/`notes`)
- **Current behaviour:** Any user of the unlocked app can type a new passphrase twice and export the whole vault. The export can go to any folder or to the share sheet (email, chat, Drive).
- **Problem:** This bypasses every per-item gate. For comparison, in the normal screens:
  - card and bank PINs and passwords use `confirmEveryTime` on every reveal (`hooks/useCards.ts:116-121`, `hooks/useLogins.ts:74`);
  - card numbers use `confirmWithBiometrics`.
- **Scenario:** A1 picks up the phone while the app is open (default auto-lock is 30 s in the background and has no foreground idle timeout). In about 20 seconds they reach Settings → Backup, type `aaaaaaaa` (allowed, see VLT-05), and share the file to themselves. Everything is now theirs offline.
- **Expected vs. actual:** Expected: export ≥ the strongest per-item gate. Actual: export has no gate at all.
- **Impact:** Total confidentiality loss, including the fields the product says are "biometrics every time".
- **Remediation (local):** require a fresh PIN entry (preferred; it proves knowledge of the vault key), or `confirmEveryTime`, immediately before `collectBundle`. Do the check in the service (`exportBackup` should accept a proof token) rather than only in the screen. Apply the same gate to "Replace my vault" restore.
- **Verify:** a UI test shows that cancelling the auth prompt never calls `collectBundle`; a service test shows `exportBackup` throws without a valid proof.
- **Regression tests:** export, restore-replace and the auth-cancel paths.

### VLT-03 — `changePin` can permanently break PIN unlock (Medium)
- **Category:** Integrity / Availability · CWE-362 · **Confidence:** High · **Confirmed by PoC** (`scratchpad/poc/audit.poc.test.ts`, 2 tests passing)
- **Files:** `src/services/auth/vault.ts:89-100`, `222-229`; `src/services/crypto/keys.ts:22-34`
- **Current behaviour, failure mode A (race):**
  - `changePin` calls `wrapDekWithPin(requireSessionKey(), nextPin)`.
  - `requireSessionKey()` returns the **live** `sessionDek` buffer, and `wrapDekWithPin` awaits scrypt *before* `seal(kek, dek)`.
  - If `lockVault()` runs during that await (for example, the app is backgrounded with auto-lock set to "Immediately"), `clearSessionKey()` zero-fills that buffer in place.
  - The new PIN therefore wraps **32 zero bytes**, overwriting the real wrap.
  - The PoC confirms that unwrapping with the new PIN yields an all-zero DEK.
- **Current behaviour, failure mode B (non-atomic writes):**
  - Salt, KDF params and the wrapped DEK are written as three separate `writeSecure` calls.
  - The PoC kills the process at the third write: **neither the old nor the new PIN unlocks**.
- **Impact:**
  - Without biometric unlock enabled, the vault becomes unrecoverable: the DB can't be opened, and the only way out is "Forgot PIN → erase".
  - With biometrics enabled, a later `changePin` re-derives the zero DEK through `unlockWithPin` and propagates the damage.
- **Remediation (local):**
  1. Copy the DEK before any await (`const dek = new Uint8Array(requireSessionKey())`), and abort if the vault was locked meanwhile.
  2. Store `{salt, params, wrapped}` as **one** SecureStore item (versioned key `vaultlet.v2.pin`), so the write is atomic. Keep the previous item until the new one has been verified by unwrapping it.
  3. More broadly, make `requireSessionKey` return a copy, or expose `withSessionKey(fn)`.
- **Verify:** the PoC tests should now fail, meaning the bug is gone. Add them to `src/services/auth/__tests__/vault.test.ts`.

### VLT-04 — PIN back-off can be bypassed by changing the device clock; no trivial-PIN blocklist (Medium)
- **Category:** Auth (MASVS-AUTH) · CWE-307 · **Confidence:** High · **Confirmed by PoC**
- **Files:** `src/services/auth/lockout.ts:22-30`; `src/services/auth/vault.ts:138-143` (`now = Date.now()`); `src/app/lock.tsx:47-49` (the wipe is decided in the UI)
- **Current behaviour:** `lockedUntil` is an epoch time compared with `Date.now()`.
- **Scenario:**
  - A2 makes 5 guesses, sets the phone's date an hour ahead, guesses again, and repeats. The PoC ran 20 extra guesses this way, with no wait.
  - "Erase after 10 wrong PINs" is **off by default** (`stores/settingsStore.ts:73`).
  - Combined with common PINs (`123456`, `000000`, birthdays), a targeted guess becomes practical.
  - Moving the clock *backwards* after a lockout extends it arbitrarily, which is an availability problem.
- **Remediation (local):**
  - Count attempts and enforce a delay that does not depend on wall time. Options: persist attempt counts and require a fixed elapsed **monotonic uptime** (`SystemClock.elapsedRealtime` / `ProcessInfo.systemUptime`) across a reboot-aware scheme, or simply make the PIN derivation itself slow per attempt after N failures.
  - Treat `now < lastFailureAt` as tampering and keep the lockout in place.
  - Reject trivial PINs at creation and on change.
- **Tests:** clock-forward and clock-backward cases; blocklist.

### VLT-05 — Weak backup passphrases accepted (Medium)
- **Category:** Crypto (MASVS-CRYPTO) · CWE-521 · **Confidence:** High · **Confirmed by PoC**
- **Files:** `src/utils/passphrase.ts:15-25` (the score is clamped to a **minimum of 1** for any input of 8 or more characters); `src/app/(app)/settings/backup.tsx:88` (`canExport = strength > 0`); `src/services/backup/format.ts:105` (length check only)
- **Problem:** `password`, `12345678`, `aaaaaaaa` and `qwertyui` are all exportable. Backups are explicitly meant to sit in Drive or email, where offline guessing has no limit. scrypt N=2¹⁶ costs about 150 ms per guess, which does not stop a dictionary attack.
- **Remediation (local):**
  - Require strength ≥ 3, or a generated multi-word passphrase by default.
  - Reject common or keyboard patterns.
  - Consider N=2¹⁷ to 2¹⁸ for backups; they are rare operations.
  - Enforce the policy in `encryptBackup` as well, not only in the UI.
- **Tests:** the policy table; `encryptBackup` rejects weak passphrases.

### VLT-06 — Security settings and destructive actions lack step-up auth; reveal gate fails open (Medium)
- **Category:** Auth · CWE-306 · **Confidence:** High · **Confirmed**
- **Files:**
  - `src/app/(app)/(tabs)/settings.tsx:221` ("Confirm before revealing" off), `:240` ("Block screenshots" off), `:255` ("Erase after 10"), `:144-158` (disable biometrics), `:174-184` (erase the vault after typing DELETE)
  - `src/app/(app)/settings/backup.tsx` ("Replace my vault")
  - `src/hooks/useCards.ts:69-72` and `src/hooks/useConfirmIdentity.ts:17`: reveal checks are skipped whenever `capability.available` is false (no enrolled biometrics, or `canUseBiometricAuthentication()` false)
- **Scenario:** A1 switches "Confirm before revealing" off, then reveals or copies every card number and ID number. They can also erase or replace the vault (an availability and integrity attack).
- **Remediation:** route all of these through one `requireStepUp(reason)` policy service: device credential or PIN, falling back to the vault PIN rather than *passing* when biometrics are unavailable.
- **Tests:** each toggle requires step-up; the fallback asks for the PIN.

### VLT-07 — Android clipboard auto-clear probably fails once the app is backgrounded (Medium)
- **Category:** Data leakage (MASVS-PLATFORM / MASVS-STORAGE) · CWE-200 · **Confidence:** Medium · **Probable** (needs a device test)
- **Files:** `src/services/clipboard/secureCopy.ts:17-48`; `modules/secure-clipboard/android/.../SecureClipboardModule.kt:25-37` (no expiry on Android)
- **Current behaviour:** The clear runs on a JS timer and first *reads* the clipboard to compare digests. On Android 10+, apps in the background cannot read the clipboard, so `getStringAsync` returns empty and nothing is cleared.
  - The usual flow is copy → switch to another app to paste, so the timer fires while Vaultlet is in the background.
  - `flushSensitiveClipboard` on lock does nothing because `pending` was already set to null.
- **Impact:** The PAN, password or PIN stays in the clipboard, where any foreground app or keyboard can read it.
- **Remediation:**
  - Clear natively on Android with `ClipboardManager.clearPrimaryClip()` (API 28+). Track your own clip by a random label or timestamp in the `ClipDescription` instead of reading the contents.
  - Also clear on the next `active` event if the deadline has passed.
- **Verify on device:** copy, switch to Notes, wait past the timeout, then paste.

### VLT-08 — Restore is not atomic across the database and the files (Medium)
- **Category:** Integrity / Availability · **Confidence:** High · **Confirmed (code)**
- **Files:** `src/services/backup/bundle.ts:370-546` (transaction at `:379`; `io.deleteAll()` at `:543`; blob writes at `:544`); `src/services/backup/index.ts:132-134`
- **Current behaviour:**
  - The DB transaction commits first; in "replace" mode this has already deleted every old row.
  - Then **all old blobs are deleted**.
  - Then each new blob is written synchronously.
- **Problem:** Disk full, an exception, the OS killing the app, or a lock in the middle leaves document rows pointing at missing files. In "replace" mode the previous files are already gone, which is permanent loss (unless the user still has another backup). The UI says "Couldn't restore. Nothing was changed.", which is false after the commit.
- **Remediation (local):**
  1. Write the new blobs to a staging folder first.
  2. Run the DB transaction.
  3. Atomically swap the folders (rename), and delete the old blobs only after the commit.
  4. On start-up, reconcile orphaned staging folders.
- **Tests:** a fault-injecting `io.write` (throw on the Nth file) leaves the old vault intact.

### VLT-09 — Auto-lock fires only on return to the foreground; DEK stays in memory while backgrounded; 10-minute grace (Low)
- **Files:** `src/hooks/useAutoLock.ts:20-45`; `src/services/externalActivity.ts:6`
- **Behaviour:**
  - With a non-zero timeout, locking happens only when an `active` event arrives. While the app sits in the background for hours, the DEK, the open DB and the decrypted query cache stay in memory.
  - Opening a picker or the share sheet grants a 10-minute grace period.
  - There is no foreground idle timeout.
- **Impact:** Increases exposure to A5 (memory) and A1.
- **Fix:** run a background timer or headless task to lock at the deadline; add a foreground inactivity timeout; cap the grace at the configured timeout plus a short buffer.

### VLT-10 — PDF sharing does not redact (Low)
- **Files:** `src/services/documents/sharing.ts:34` (no masks for non-JPEG), `:189-208` (the label is vector text at 0.38 opacity, trivially removable), `:259-261` (a single PDF without a label is shared byte for byte, keeping the original metadata and text layer)
- **Mitigating factor:** the UI says "Shared as it is — parts of a PDF can't be hidden" (`documents/[id]/share.tsx:261`).
- **Fix:** rasterise PDF pages (render → mask → re-encode), or block "hide number" for PDFs; strip metadata on re-save.

### VLT-11 — App variant falls back to `development` (Low)
- **Files:** `app.config.js:13` and `src/constants/config.ts:7`.
- **Behaviour:** A release built without `APP_VARIANT` (for example `npx expo run:android --variant release`) becomes the dev variant. This:
  - enables `dev/diagnostics` (a test-data generator) through `app/_layout.tsx:89`;
  - turns screenshot blocking off by default;
  - uses the `vaultlet-dev` scheme.
- **Fix:** default to `production`, and fail the build if the variant is unknown.

### VLT-12 — Plaintext metadata outside the encrypted store (Low, CWE-312)
- **MMKV (not encrypted):** `recentSearches` (text only; digits are excluded) can hold names, banks and sites (`stores/settingsStore.ts:81`), plus `activeProfileId` and `lastBackupAt`.
- **expo-notifications:** persists scheduled notification content in SharedPreferences (`SharedPreferencesNotificationsStore.kt`). Titles name banks, family members and document types (`services/notifications/scheduler.ts:133`).
- **Fix:** encrypt MMKV (an `encryptionKey` from SecureStore), or keep recent searches inside the DB; keep notification text generic ("A bill is due soon").

### VLT-13 — Network-capable components despite the "zero remote calls" claim (Low, unverified)
- **What is in the build:** the merged manifest has `INTERNET`, Firebase `FirebaseInstanceIdReceiver`/`FirebaseInitProvider` (from `expo-notifications`), ML Kit init/registrars, and GMS document scanning.
- **Unverified:** ML Kit and Play services may send usage or diagnostic data to Google. **No traffic capture was performed.**
- **Fix:** run a proxy/pcap test of a release build. If confirmed, strip FCM (no push is used), disable Firebase data collection, consider the bundled ML Kit document scanner alternatives, and consider `blockedPermissions: ['android.permission.INTERNET']` (already noted as optional in the PLAN).

### VLT-14 — Full document numbers are loaded into list queries and the cache (Low)
- **Location:** `services/repositories/documentRepository.ts:57` runs `select()` on all columns, including `number`, for every list and prime (`hooks/useVaultPrime.ts:27`).
- **Comparison:** cards and accounts use summary projections.
- **Fix:** project `numberLast4` (plus a "has number" flag) and add `getNumber(id)` behind `confirmIdentity`.

### VLT-15 — iOS app-switcher shield may miss the snapshot (Low, unverified)
- **Location:** `components/security/PrivacyShield.tsx:17-21` renders a JS overlay with an 80 ms fade-in after the `inactive` event.
- **Problem:** iOS snapshots synchronously, so the overlay can arrive too late. iOS has never been built.
- **Fix:** add a native snapshot cover (in an AppDelegate subscriber through a config plugin) on `applicationWillResignActive`.

### VLT-16 — Fragile key-loss paths (Low)
- `unlockWithBiometrics` decides "invalidated" by matching the error message (`vault.ts:198-203`). A different OS message is treated as "cancelled", so a stale biometric copy is never cleaned up.
- `ensureFreshInstallState` deletes **all** keys whenever the MMKV marker is missing (`installGuard.ts:11-15`). If MMKV is corrupted or reset while the DB is intact, the vault is lost.
- **Fix:** use the error codes from expo-secure-store; store the install marker next to the DB (for example a sentinel file), or check that the DB file exists before wiping.

### VLT-17 — Dependencies and supply chain (Low)
`npm audit` reported 62 issues (10 moderate, 52 high, 0 critical). Almost all are in dev or build tooling:
- jest → `micromatch` → `braces` (GHSA-vfj7-8cjw-p6xm)
- drizzle-kit → `esbuild` (GHSA-67mh-4wv8-2f99)
- `@expo/code-signing-certificates` → `node-forge` (GHSA-86w9-cpqp-85rv); expo-updates is disabled in the manifest
- `xcode` → `uuid`

**Runtime-relevant:**
- `expo-router` → `query-string` → `decode-uri-component` (GHSA-vcc3-ghjq-m6fr): a malformed percent-encoded deep link could cause a denial of service. Impact is low.
- npm's suggested "fixes" are mostly semver-major downgrades or upgrades that are **not** compatible with SDK 57. Do not apply `npm audit fix --force`.

**Other observations:**
- `pdf-lib@1.17.1` has had no upstream release since 2021, and it parses user PDFs.
- `react-native-pdf`/pdfium parses untrusted PDFs in-process.
- `@shopify/flash-list` is unused.
- Most dependencies use caret ranges; the lockfile pins them.

### VLT-18 — Family profiles are not a security boundary (Info)
`profileId` is a filter column only (`profileRepository.ts`). Anyone who unlocks the vault can see, search, export and delete every profile's items. There are no per-profile keys or authentication. This is consistent with the stated feature, but the UI and docs should never call it "private".

### VLT-19 — OS backup and device-to-device handling (Info, unverified)
- **iOS:** the DB, blobs and MMKV are not excluded from iCloud/iTunes backup. The ciphertext is uploaded, though without the device-only keys it is useless.
- **Android:** `allowBackup=false` is set, but on Android 12+ device-to-device transfer is governed by `dataExtractionRules` (only the secure-store rules from expo-secure-store are present).
- **Effect:** in both cases the vault cannot be recovered on a new device without a `.vaultlet` backup. That is the intended design, but it should be stated in onboarding. Verify on devices.

---

## 7. Encryption and key-management assessment

| Item | Assessment |
|---|---|
| Algorithms | AES-256-GCM, 96-bit random IV per seal, 128-bit tag, version byte (`aes.ts`). Correct use of the API; tag verified; AAD binds file id and variant (`encryptedFileStore.ts:14-15`) and the backup header (`format.ts:42`). ✅ |
| Randomness | `QuickCrypto.randomBytes` (native CSPRNG), `randomUUID` v4. ✅ |
| Nonce reuse | Random 96-bit IVs under one DEK. The birthday bound is far beyond realistic blob counts. ✅ |
| DB | SQLCipher with a raw 256-bit key (`x'…'`), `cipher_memory_security = ON`, wrong key detected by a first read; WAL is encrypted by SQLCipher. Cipher defaults (page HMAC, KDF skipped for raw keys) were not verified on device. ✅/⚠️ |
| Key hierarchy | One DEK for the DB and the files. PIN wrap (scrypt N=2¹⁵) plus a raw biometric copy (Keystore `setUserAuthenticationRequired(true)` with BiometricPrompt `BIOMETRIC_STRONG`; iOS `.biometryCurrentSet`). Sound shape, but the PIN path is **not hardware-bound** (VLT-01). |
| Key in memory | `requireSessionKey()` hands out the live buffer, which is wiped in place on lock. This caused VLT-03. `bytesToHex(key)` for `PRAGMA key` and `bytesToHex(dek)` for biometric storage create immutable JS strings that cannot be wiped (acknowledged as best effort in `encoding.ts:42`). |
| Rotation | Changing the PIN only re-wraps the key (documented). There is no DEK rotation: someone who once captured an old wrap plus the old PIN keeps access to all future data until the vault is re-created. |
| Downgrades | Backup KDF params are bounded (2¹⁴–2²⁰, r=8, p=1) and authenticated. ✅ PIN KDF params are read from SecureStore without validation (only exploitable by someone who can already write there). |
| Recovery | No PIN recovery, by design. Losing the device, reinstalling, or changing biometric enrolment means a PIN or backup is required. VLT-03, VLT-08 and VLT-16 create **accidental** permanent-loss paths. |

## 8. Authentication and biometric assessment

- **Gate:** routes are protected by `Stack.Protected` based on `sessionStore.status` (`app/_layout.tsx:80-93`). Data access is enforced in practice because `getDatabase()` throws when the DB is closed and `requireSessionKey()` throws while locked. Locking closes the DB, purges temp files, flushes the clipboard and clears React Query (`useVault.ts:62-66`). ✅
- **Biometric unlock** is cryptographic: the key is only released after strong biometric authentication on Android, and iOS uses the current enrolment set. ✅ Invalidation handling is fragile (VLT-16).
- **Reveal and copy gates** are UI-level checks using `authenticateAsync`, a boolean that is not bound to any key. That is acceptable inside one process, but they are inconsistent and **bypassable through export and settings** (VLT-02, VLT-06).
- **PIN entry:** 6 digits, no blocklist, lockout based on the wall clock (VLT-04). The wipe-after-N option is enforced in the lock screen UI (`lock.tsx:47`).
- **No debug authentication shortcuts** were found. Dev routes are guarded by the variant flag, which fails open (VLT-11).

## 9. Local storage and data-leakage assessment

| Store | Contents | Protection |
|---|---|---|
| `SQLite/vaultlet.db` (+WAL) | All records | SQLCipher ✅ |
| `documents/vault/*.bin` | Images, PDFs, thumbnails | AES-GCM ✅; iOS `NSFileProtectionComplete` (unverified) |
| `cache/vaultlet-tmp/**` | Plaintext PDFs, share copies, OCR copies | Deleted on dispose, on lock and at start ✅. Plaintext exists while the share sheet or viewer is open |
| Capture caches (`ImagePicker`, `Camera`, `DocumentPicker`, `ImageManipulator`, `mlkit_docscan_ui_client`) | Plaintext captures | Deleted after import plus swept ✅. Other library paths are not enumerated (iOS paths unverified) |
| MMKV `vaultlet.preferences` | Settings, recent searches, profile id | **Plaintext** (VLT-12) |
| SecureStore | Wrapped DEK, salt, params, attempt counter, biometric DEK | Keystore/Keychain ✅ (VLT-01 caveat) |
| expo-notifications SharedPreferences | Scheduled titles and bodies | **Plaintext** (VLT-12) |
| Clipboard | Copied secrets | Marked sensitive and expiring on iOS ✅; Android clearing is suspect (VLT-07) |
| Screenshots / recents | — | FLAG_SECURE app-wide by default on Android ✅ (can be switched off without auth, VLT-06); iOS shield unverified (VLT-15) |
| Logs / analytics | — | No `console.*`, no analytics SDK in JS ✅ |
| Navigation params | Entity ids only; the card scan result travels through an in-memory store ✅ | — |

## 10. Backup, restoration and sharing assessment

**Backup format:**
- `VLT1` magic, then version, KDF JSON, salt, then the GCM box over gzip(JSON).
- The header is authenticated; truncation, tampering and replacement are detected (the existing unit tests cover tamper and wrong passphrase) ✅.
- Wrong-passphrase handling gives one generic error ✅.
- The payload is validated with zod, file ids are checked against a UUID regex (`encryptedFileStore.ts:24`), so path traversal through blob ids is not possible ✅, and files can only attach to newly imported documents ✅.
- KDF params are bounded ✅. Input is capped at 512 MB, but the decompressed size is **not** bounded (PERF-01). Errors contain no secrets ✅.

**Gaps:**
- No step-up authentication (VLT-02)
- Weak passphrases allowed (VLT-05)
- Restore is non-atomic (VLT-08)
- Everything is processed in memory (PERF-01)
- There is no "test restore" or verify-after-export step

**Sharing:**
- Image masking is real redaction: the pixels are painted in Skia and re-encoded as JPEG with no EXIF ✅.
- Automatic number detection depends on OCR. The UI warns when nothing is found and asks the user to check each page ✅.
- PDFs are not redacted (VLT-10).
- Temp copies are deleted after `shareAsync` resolves. On Android this may happen before the receiving app has read the file (a reliability issue; unverified).
- File names come from the document title, sanitised (`tempFiles.ts:30-37`), which may reveal personal names (Info).
- Sharing cannot happen while locked, because it needs the DEK ✅.

## 11. Dependency and supply-chain assessment

See VLT-17.
- There are no install-time scripts in this repo's own `package.json`.
- Native dependencies with broad capabilities: `react-native-blob-util` (FileProvider over `external`, `files` and `cache`, not exported), `react-native-document-scanner-plugin` (GMS), ML Kit.
- There is a single crypto library (quick-crypto) plus `expo-crypto` (UUID only); they do not conflict.
- `better-sqlite3` and `drizzle-kit` are dev-only.
- `npm audit` sends the dependency tree, not source code, to the npm registry. This was considered acceptable.

## 12. Platform-specific assessment

**Android (from the debug dev-variant merged manifest; the release manifest was not available):**
- `allowBackup=false` ✅
- Only `MainActivity` is exported (launcher plus the `vaultlet-dev` scheme). Deep links lead only to routes behind the lock ✅.
- All FileProviders have `exported=false` and grant per URI ✅.
- `FirebaseInstanceIdReceiver` is exported, protected by the `c2dm.SEND` permission (standard).
- `debuggable=true` and `usesCleartextTraffic=true` appear **only in the debug** manifest (`android/app/src/debug/AndroidManifest.xml:6`). The release build is unverified.
- No WebView use. `SCHEDULE_EXACT_ALARM` is declared.

**iOS:** **unverified throughout** (no `ios/` folder, never built). This covers:
- the Keychain class (`WHEN_UNLOCKED_THIS_DEVICE_ONLY` is configured)
- the Data Protection entitlement (`NSFileProtectionComplete`)
- the pasteboard (`localOnly` and an expiry are implemented)
- the app-switcher snapshot (VLT-15), backup exclusion (VLT-19), ATS (default) and the Face ID usage string (present)

## 13. Performance findings

### PERF-01 — Backup and restore entirely in memory and on the JS thread (Medium, probable)
- **Files:** `services/backup/bundle.ts:313-351`; `services/backup/format.ts:100-140`; `services/backup/index.ts:61-134`
- **Behaviour:**
  - Every file is decrypted and turned into base64 strings, which are placed in one JSON string, then UTF-8 bytes, then gzip output, then a sealed copy, then a concatenated copy.
  - Peak memory is roughly 4–6× the vault's file size, all on the JS heap.
  - Restore does the reverse and then synchronously AES-encrypts and writes every blob.
- **Impact:** At around 100–200 MB of documents, OOM or multi-second UI freezes are likely on mid-range phones, and the user's only recovery path breaks. **Not measured.**
- **Fix:** a streaming or chunked format (for example a framed sequence of individually sealed records, or a ZIP of sealed entries with a manifest), processed incrementally, with progress reporting and memory caps.
- **Benchmark:** use Diagnostics → test data with 50 documents × 3 MB, then export and import while watching `adb shell dumpsys meminfo com.vaultlet.app.dev` and JS FPS.

### PERF-02 — Synchronous full reloads (Low, theoretical)
- `useVaultPrime` (`hooks/useVaultPrime.ts:21`) runs about 9 synchronous queries on the JS thread at unlock, including `logins.health()`, which scores every password.
- Each mutation invalidates and re-lists a whole table.
- `syncReminders` cancels and then reschedules **all** notifications after each change (`scheduler.ts:110-138`), each one a native call.
- The PLAN says the app was tested with 50–100 cards. Only profile it further if users report slowness.

### PERF-03 — Non-virtualised lists (Low)
`logins/index.tsx:75` (`ScrollView` + `map`), and the accounts and bundle lists, are not virtualised. FlashList is a dependency but is not imported anywhere. The documents tab uses `FlatList` ✅.

### PERF-04 — Decrypted images cached as base64 strings (Low)
`useDocumentImage` keeps data URIs with `gcTime` of 5 minutes for thumbnails and 15 s for originals (`hooks/useDocuments.ts:87`). This is a 33% size inflation plus string copies, and the plaintext stays on the JS heap. Consider a native decrypt-to-memory image source, or smaller thumbnails and shorter retention.

## 14. Architecture and code-quality findings

- **ARCH-01 (Medium): the DEK accessor leaks a mutable buffer.**
  - `requireSessionKey` is exported through the crypto barrel and used by `db/client`, `storage/encryptedFileStore`, `vaultSession` and `auth/vault`.
  - CLAUDE.md says "DEK stays inside `services/crypto`", which is not literally true.
  - This is the root cause of VLT-03.
  - Recommendation: replace it with `sealWithSession(data, aad)`, `openWithSession(...)`, `withSessionKeyCopy(fn)` and `sqlcipherKeyHex()`.
- **ARCH-02 (Medium): step-up authentication policy is scattered.**
  - `useCardSecret`, `useCardPin`, `useConfirmIdentity`, `useAccounts` and `useLogins` each implement different semantics.
  - Backup and settings have no gate at all.
  - Recommendation: create `services/auth/policy.ts` with named actions (`reveal.cardNumber`, `reveal.pin`, `export.backup`, `settings.security`, `vault.erase`) mapped to the required factor. Hooks should call only this.
- **ARCH-03 (Low): lock semantics are split between the service and the UI.**
  - `queryClient.clear()` and the status update live in `useVault.lock`.
  - `lockVault()` itself is also called from `openDatabaseOrLock` and from `destroyVaultKeys`, which don't touch the UI state.
  - "Wipe after N" is decided in `lock.tsx`.
  - Recommendation: a single vault state machine in the services layer that emits events; the UI subscribes.
- **ARCH-04 (Low): dev code ships in production bundles.**
  - `services/dev/testData.ts` (666 lines), `useTestData` and the dev routes are gated only at runtime (VLT-11).
  - Recommendation: exclude them with `process.env.EXPO_PUBLIC_*` dead-code elimination, or a Metro blocklist in production.
- **Positives:**
  - Clear layering enforced by ESLint
  - Repositories built against a driver-agnostic type and tested on real SQLite
  - zod at the trust boundary
  - Consistent naming and small focused services
  - Strict TypeScript; lint and typecheck clean
- **Target architecture:** keep the current layering, and add:
  1. A `crypto/session` facade (ARCH-01)
  2. An `auth/policy` module (ARCH-02)
  3. A `vault/stateMachine` (ARCH-03)
  4. A streaming `backup/v2` (PERF-01)
- **Migration plan:** introduce the facades next to the old exports → move call sites one service at a time → delete the old exports. Use ESLint `no-restricted-imports` to ban `requireSessionKey` outside `services/crypto`.

## 15. Reliability and edge-case findings

| Edge case | Result |
|---|---|
| App killed during PIN change | **Vault bricked** (VLT-03, PoC) |
| Lock during PIN change | **Zero DEK** (VLT-03, PoC) |
| Interrupted or failed restore | **Data loss; misleading "nothing was changed"** (VLT-08) |
| Clock moved forward or back | Lockout bypassed or extended (VLT-04) |
| Biometric enrolment changed | Handled when the error text matches; otherwise treated as "cancel" (VLT-16) |
| MMKV marker lost | Keys wiped (VLT-16) |
| Large vault backup | OOM risk (PERF-01) |
| Picker, scanner or share in progress | 10-minute auto-lock grace (VLT-09); share temp file deleted when `shareAsync` resolves (possible early delete on Android, unverified) |
| Partial multi-file attach failure | Earlier files stay attached; later plaintext captures are deleted ✅ (`documentFiles.ts:113-127`) |
| Wrong PIN, wrong passphrase, tampered backup | Clean, typed errors ✅ |
| Invalid card expiry, PAN or account number | Validated in the repositories ✅ |
| Time zones | Reminders use local `REMINDER_HOUR`; not reviewed in depth (unverified) |
| Permission denial (notifications, camera) | Handled with toasts (reminders); camera handling not reviewed in depth |

## 16. Test-coverage gaps

The existing suite has 25 suites and 227 tests, all passing. It covers crypto round-trip and tamper, vault and lockout logic, repositories on real SQLite, backup format and bundle merge/replace, masking geometry, parsers and validators.

**Missing:**
- `changePin` concurrency and atomicity (VLT-03)
- Clock tampering (VLT-04)
- Restore fault injection (VLT-08)
- Step-up authentication on export and settings (VLT-02, VLT-06)
- `encryptedFileStore` (expo-file-system is not exercised), `tempFiles` purge, `documentFiles` capture paths
- `db/client` with SQLCipher (only on-device diagnostics exist)
- Migrations from each historical schema version, with data
- `useAutoLock` / `SessionManager` behaviour
- Clipboard clearing
- Sharing render output (does masking actually change the pixels?)
- Notification scheduler idempotency
- No UI, E2E (Maestro) or iOS tests, no performance regression tests, and no CI to run any of them

## 17. Automated checks and results

| Check | Command | Exit | Result |
|---|---|---|---|
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | 0 | No errors |
| Lint | `npm run lint` (`expo lint`) | 0 | No errors (includes the layer-boundary rules) |
| Unit tests | `npx jest --ci` | 0 | 25 suites, 227 tests passed |
| Dependency audit | `npm audit --json` | 1 (findings) | 62 issues: 0 critical, 52 high, 10 moderate (see VLT-17) |
| Secret scan | `git ls-files` + regex for keys, tokens and private keys; deleted-file names in history | — | Only test fixture passwords in `__tests__`; no keys or tokens. Old build artefacts in history are not secrets |
| Audit PoCs | `npx jest --roots <scratchpad>/poc --modulePaths ./node_modules` | 0 | 7/7 passed, confirming VLT-03 (two modes), VLT-04 and VLT-05 |
| KDF cost | Node `scryptSync` N=2¹⁵ r=8 | — | 73.8 ms per guess per core; 14 cores → about 1.5 h for 10⁶ PINs |
| **Not run** | SAST/MobSF, bundle analysis, dead-code tools, release build, device tests, network capture | — | Tools not configured; these require a device and a release build. Nothing was installed |

The PoC test file lives in the session scratchpad, not in the repo. To keep the reproductions, copy its cases into `src/services/auth/__tests__/`.

## 18. Positive security controls verified

- AES-256-GCM with random IVs, verified tags and AAD binding (record id, file variant, backup header)
- CSPRNG for keys, IVs, salts, UUIDs and generated passwords; the generator uses unbiased rejection sampling (`utils/passwords.ts:30-67`)
- The PIN is never stored; a wrong PIN is detected through GCM authentication
- SQLCipher with a raw key and `cipher_memory_security`
- Biometric DEK protected by a strong-biometric Keystore key (Android) and `.biometryCurrentSet` (iOS; confirmed in the library source)
- Backup header authenticated, KDF params bounded, payload validated with zod, file ids regex-checked (blocks traversal), files attach only to new documents
- Image redaction burns into the pixels; imports are re-encoded without EXIF
- `expo-image` uses `cachePolicy="none"` for decrypted images; temp and capture folders are purged on lock and start
- No console logging or analytics; notification text never contains numbers; Android lock-screen visibility is `PRIVATE`
- `allowBackup=false`; FLAG_SECURE on by default; FileProviders not exported
- Login links are restricted to http(s) (`utils/passwords.ts:82-86`); the card scan result never goes through route params; recent searches exclude digits
- Protected route groups unmount on lock; React Query is cleared on lock

## 19. Unverified areas and audit limitations

- **iOS entirely**: the app has never been built.
- **Runtime behaviour on a device**: clipboard clearing, FLAG_SECURE in recents, shield timing, temp-file lifetime under the share sheet, SQLCipher cipher settings.
- **Network**: no traffic capture.
- **Android release manifest and R8/minify settings**.
- **Native library internals**: `react-native-pdf`, `blob-util`, document scanner, ML Kit telemetry.
- **Performance numbers**: none were measured on a device.
- **Code not read line by line**: the presentational components and design system were not read line by line (only searched for sensitive calls). Some security-irrelevant routes (best-card, benefits, tidy, family sort) were skimmed only.
- **Transitive dependency code**: not reviewed beyond `npm audit`.

## 20. Prioritised remediation roadmap

### Stage A — Immediate (before any release)

| # | Findings | Change | Effort | Regression risk | Acceptance criteria / tests |
|---|---|---|---|---|---|
| A1 | VLT-02, VLT-06, ARCH-02 | `auth/policy` step-up (vault PIN or device credential) for export, restore-replace, erase, the reveal/screenshot/biometric toggles; the reveal fallback asks for the PIN instead of passing | M | Low | Cancelling the auth prompt blocks the action; service-level guard tested |
| A2 | VLT-03, ARCH-01 | Copy the DEK before awaits; single atomic `pin` SecureStore item (v2) with verify-then-replace; migrate v1 on unlock | S–M | Medium (key migration) | PoC tests now fail (bug gone); migration test from v1 |
| A3 | VLT-08 | Staged blob writes, then DB transaction, then swap; correct the error text | M | Medium | Fault-injection test leaves the old vault intact |
| A4 | VLT-05 | Passphrase policy (≥ 3, blocklist), generated passphrase by default, enforced in `encryptBackup` | S | Low | Policy unit tests |
| A5 | VLT-04 | Lockout independent of the wall clock; PIN blocklist | S–M | Low | Clock-forward and clock-backward tests |
| A6 | VLT-07 | Native `clearPrimaryClip`; clear on resume after the deadline | S | Low | Device check plus a module test |
| A7 | VLT-01 | Hardware-bound KEK component (Keystore HMAC / Secure Enclave ECDH) + an option for a longer PIN | L | Medium–High (unlock path) | Wrap cannot be opened off-device; v1 → v2 migration; on-device timing ≤ 500 ms |

### Stage B — Short term

| # | Findings | Change | Effort |
|---|---|---|---|
| B1 | PERF-01 | Streaming backup v2 with chunked sealing and memory caps; keep a v1 reader | L |
| B2 | VLT-09 | Background lock timer and foreground idle timeout; shorter grace period | S |
| B3 | VLT-11, ARCH-04 | Fail-closed variant; strip dev code from production | S |
| B4 | VLT-12, VLT-14 | Encrypted MMKV or recents moved into the DB; generic notification text; project doc `last4` | S–M |
| B5 | VLT-16 | Error-code-based biometric invalidation; safer install guard | S |
| B6 | Tests | Add the §16 gaps; CI (GitHub Actions: typecheck, lint, jest) | M |
| B7 | VLT-13 | Release-build traffic capture; strip FCM; decide on blocking `INTERNET` | M |

### Stage C — Long term

| Change | Effort |
|---|---|
| PDF rasterising redaction (VLT-10) | L |
| iOS build plus a native snapshot shield (VLT-15, VLT-19) | L |
| Vault state machine (ARCH-03) | M |
| FlashList lists (PERF-03) | S |
| Native image decrypt path (PERF-04) | M |
| Maestro E2E flows for lock, reveal, backup and restore | M |
| DEK rotation tool | M |
| Dependency hygiene (replace or monitor `pdf-lib`, Renovate) | S |

## 21. Release-blocking issues

1. **VLT-02**: export without step-up authentication. This contradicts the "biometrics every time" promise.
2. **VLT-03**: PIN change can brick the vault.
3. **VLT-08**: restore can destroy data while reporting success.
4. **iOS release**: blocked until it has been built and verified at all (section 12).

**Strongly recommended before release:** VLT-01, VLT-04, VLT-05, VLT-06, VLT-07.

## 22. Final risk assessment and release recommendation

- **Encryption at rest and integrity:** strong.
- **Overall risk is High**, driven by authentication and recovery design rather than by the cryptographic primitives:
  - an unlocked-app attacker can exfiltrate everything in seconds (VLT-02);
  - a device-level attacker can recover the PIN in hours (VLT-01);
  - two code paths can cause permanent data loss for legitimate users (VLT-03, VLT-08).
- **Not ready for a production release.** After Stage A, re-audit the changed areas and perform the device and network verifications in section 19.
- **No claim of completeness.** This audit does not certify Vaultlet as secure. Areas not inspected or not verified are listed in sections 2 and 19.
