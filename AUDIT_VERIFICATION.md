# Vaultlet: Verification of Critical and High Findings and Release Blockers

- **Date:** 2026-10-24
- **Input:** `AUDIT_REPORT.md` (2026-10-23, commit `cbdc898`)
- **Rules followed:** no production code was changed. The reproductions are in [`docs/audit-poc/`](docs/audit-poc/README.md).

## 0. What changed since the audit

The working tree now contains **uncommitted** changes to 37 files, plus new files: `services/auth/policy.ts`, `hooks/useStepUp.ts`, `StepUpHost`, `modules/monotonic-clock`, `utils/pin.ts`, and staged restore in `encryptedFileStore`. These changes target VLT-02 to VLT-08. They were not written during this verification.

Every finding below was therefore checked twice:

1. **At `cbdc898`**, the audited commit: is the finding real?
2. **In the working tree:** does the fix hold, and what is left over?

Both runs execute the app's real service code under Jest, with the native modules (SecureStore, file system, sharing, local authentication) faked in memory and SQLite provided by `better-sqlite3`. The `cbdc898` runs used `git archive` into the session scratchpad.

The audit had no Critical findings. Its High findings are VLT-01 and VLT-02. VLT-03 and VLT-08 (both Medium) were also re-verified, because the audit listed them as release blockers.

## 1. Verdict

| ID                                                            | Audit severity | Verified severity                                                                                                               | At `cbdc898`                                          | Working tree                                                  | Release-blocking?                                           |
| ------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| VLT-02 Export with no step-up                                 | High           | **High** (unchanged)                                                                                                            | **Confirmed**, reproduced end to end                  | **Fixed.** The grant is enforced in the service; 6 tests pass | Yes at `cbdc898`; **no** once the working tree is committed |
| VLT-03 `changePin` destroys the PIN path                      | Medium         | **Medium → High (data integrity).** A new consequence was found: the next PIN change puts an all-zero key into the open session | **Confirmed**, 2 reproductions                        | **Fixed.** 2 tests pass; one small UI gap remains             | Yes at `cbdc898`; no after commit                           |
| VLT-08 Restore not crash-safe                                 | Medium         | **Medium** (unchanged)                                                                                                          | **Confirmed**, reproduced through the real file store | **Fixed.** 3 crash-point tests pass                           | Yes at `cbdc898`; no after commit                           |
| VLT-01 Offline brute force of the 6-digit PIN                 | High           | **High** (unchanged; precondition stated more precisely)                                                                        | **Confirmed**, measured end to end                    | **Not fixed.** Same KDF, no hardware binding                  | **Conditional.** See §5                                     |
| VLT-02b (new) ID scans viewable and shareable with no step-up | —              | **Medium**                                                                                                                      | Present                                               | **Still present**                                             | Not blocking on its own; fix soon                           |

**Verified release blockers:**

- **At `cbdc898`:** VLT-02, VLT-03 and VLT-08.
- **After the working tree is committed:** none of these three remain. VLT-01 is the main remaining High. It should be fixed, or explicitly accepted and disclosed, before release.

Two things must be true before treating the working-tree fixes as shipped:

1. They are committed.
2. They are exercised on a device, because native code is involved (`modules/monotonic-clock`, the SAF/share paths, and the `moveSync` semantics of the real `expo-file-system`).

## 2. VLT-02: full-vault export without step-up authentication

### Execution path at `cbdc898`

1. Settings tab, `settings.tsx:371`: `router.push('/settings/backup')` with no gate.
2. `backup.tsx` `runExport` calls `useBackup.exportBackupFile` (`useBackup.ts:39-46`).
3. That calls `withExternalActivity(exportBackup)`, then `buildBackup`, then `collectBundle(getDatabase())`. `collectBundle` does `select()` on **every column** of every table: `cards.pin`, `cvv`, `bank_accounts.mpin`, `upi_pin`, `net_banking_id`, `logins.password`, `notes`.
4. Then `encryptBackup(bundle, passphrase)`, using a passphrase chosen by the person holding the phone.
5. Then `Sharing.shareAsync` or a SAF folder.

### Evidence (`docs/audit-poc/head.poc.test.ts`, 2/2 pass on `cbdc898`)

- **Static check:** none of the five files on the chain references `authenticateAsync`, `confirmEveryTime`, `confirmWithBiometrics`, `useConfirmIdentity`, a PIN check or step-up.
- **Dynamic check:** `exportBackup('aaaaaaaa', 'share')` was run against a vault seeded with a card PIN, MPIN, UPI PIN, net-banking ID and a password. Results:
  - **0 calls** to local authentication;
  - the shared file decrypts with the attacker's passphrase;
  - it contains every one of those values.

### Exploitability

- **Attacker:** A1, someone holding the phone while the app is unlocked.
- **Time window:** the app has no foreground idle timeout, and the default auto-lock is 30 s after backgrounding.
- **Difficulty:** low.
- **Why it is a real bypass:** in the normal screens these exact fields are gated by `confirmEveryTime`.
- **Caveat:** if the phone has no screen lock at all, `confirmEveryTime` passed anyway at `cbdc898`, so the bypass only adds value when a screen lock exists. That is the normal case.

### Working tree: fix verified (`wt.poc.test.ts`, 6/6 pass)

- `exportBackup(…, grant)` calls `consumeGrant(grant, 'export.backup')` **before** reading anything. It refuses:
  - a missing grant;
  - a forged token;
  - a grant issued for a different action (`reveal`);
  - a grant that has already been used;
  - an expired grant (older than 2 minutes).
- `stepUpWithDevice('export.backup')` throws: a phone screen lock or a biometric **cannot** mint an export grant. Only `stepUpWithPin` with the correct vault PIN can. A wrong PIN gives no grant and counts toward the same back-off.
- `restoreBackup(…, 'replace')` needs a `restore.replace` grant. Merge mode only adds rows and needs none, which is acceptable.
- No other caller of `collectBundle` or `exportBackup` exists (grep across `src/`).

### Additional call sites and residual gaps found

| ID          | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Evidence                                                                              |
| ----------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| **VLT-02b** | Medium   | **Identity-document scans are shown and shared with no step-up.** `documents/[id]/index.tsx` gates only the _typed_ number (`confirmIdentity`, lines 91 and 98), but the gallery, the viewer (`file/[fileId].tsx`), document share (`documents/[id]/share.tsx`) and bundle share (`bundles/[id]/index.tsx`) have no gate. The scan shows the same Aadhaar or passport number, and an unmasked copy can be sent out through the share sheet. This makes the number-reveal gate largely cosmetic for A1. | grep: no `useRevealGate`/`stepUp`/`confirmIdentity` in those files                    |
| VLT-02c     | Low      | The step-up PIN prompt (`StepUpHost`) counts wrong PINs but never applies **"Erase after 10 wrong PINs"**, which lives only in `lock.tsx:47`. An attacker holding the unlocked app can keep guessing the vault PIN inside the app, past 10, limited only by the back-off.                                                                                                                                                                                                                              | `StepUpHost.tsx` has no wipe logic; `verifyVaultPin` → `checkPin` → `registerFailure` |
| VLT-02d     | Low      | Auto-lock timeout and clipboard-clear time can still be raised with no gate (`settings.tsx:433`, `:442`). The setting gate only covers turning protections _off_.                                                                                                                                                                                                                                                                                                                                      | Code read                                                                             |

## 3. VLT-03: `changePin` can permanently destroy the PIN unlock path

### Execution path at `cbdc898`

1. `change-pin.tsx:83` calls `vault.changePin`, which calls `unlockWithPin(current)`. That function runs `setSessionKey`, which replaces the live buffer.
2. Then `wrapDekWithPin(requireSessionKey(), next)`. This passes the **live** buffer, then `await`s scrypt.
3. Meanwhile `useAutoLock` (always mounted) calls `lock()` when the app is backgrounded with auto-lock set to "Immediately". That runs `clearSessionKey()`, which runs `wipeBytes` **on that same buffer**.
4. When scrypt finishes, `seal(kek, <zeros>)`. Three separate `writeSecure` calls follow.

### Evidence (`head-vlt03.poc.test.ts`, 2/2 pass on `cbdc898`; also `round1.poc.test.ts`)

1. The race was reproduced:
   - `changePin` returns `{ok: true}`, so the UI shows "PIN changed";
   - the old PIN is now rejected;
   - the new PIN "unlocks" with an **all-zero DEK**, so the database refuses to open (`DatabaseKeyError`).
2. **New consequence:**
   - If the user recovers with biometrics (the real DEK comes back) and then changes the PIN again, `changePin(NEXT, THIRD)` calls `unlockWithPin(NEXT)`, which **replaces the session key with zeros while the database stays open with the real key**.
   - From then on, every document blob written is sealed under the zero key and can never be opened after the next unlock.
   - This is silent corruption. For that reason the severity is raised to **High (integrity / data loss)**: the likelihood of the race is low, but the impact is permanent and invisible.
3. **Crash between writes:** the process dies after the salt and params are written but before the wrapped DEK. Afterwards **both** the old and the new PIN fail.

### Exploitability

- This is not an attacker scenario. It is accidental data loss for a legitimate user.
- **Window:** two scrypt runs, about 200 ms each on the target phone per the PLAN, with auto-lock set to "Immediately", and the app backgrounded right after the confirmation PIN is entered.
- **Likelihood:** low, but nothing prevents it.

### Working tree: fix verified (`wt.poc.test.ts`, 2/2 pass)

- `changePin` now works on its own copy of the DEK (`checkPin` → `result.dek`). `requireSessionKey` is gone, replaced by `withSessionKey`, which copies and then wipes.
- Locking during the new-PIN KDF **no longer** changes the wrapped key; the test unwraps to the real DEK.
- The PIN record is one SecureStore item (`vaultlet.v2.pin`) and is verified by reading it back. It is opened in memory before it is written.
- A failed write leaves the old record and the old PIN working.

**Residual (Low):** `change-pin.tsx` has no `try/catch` around `vault.changePin`. If the keychain write throws ("Could not save the PIN"), the screen stays on "saving" with an unhandled rejection. The vault itself is safe.

## 4. VLT-08: restore is not atomic across the database and the files

### Execution path at `cbdc898`

1. `backup.tsx` `restore()` calls `useBackup.restore`, which calls `restoreBackup`, which calls `applyBundle`.
2. The DB transaction **commits**; in replace mode this has already deleted every old row.
3. Then `io.deleteAll()` removes the **whole** `vault/` folder.
4. Then each blob is written in a loop.
5. Any throw shows "Couldn't restore. Nothing was changed." (`backup.tsx:159` at `cbdc898`).

### Evidence (`head.poc.test.ts`, 1/1 pass on `cbdc898`)

This run goes through the **real** `encryptedFileStore` against an in-memory file system.

- A disk-full error was injected on the 2nd blob write of a 2-document replace restore.
- Afterwards:
  - the old document's row is gone;
  - its blob is gone;
  - restored rows exist **without** readable blobs;
  - the UI message claims nothing changed.

### Exploitability

- Accidental data loss: a full disk, an OS kill, or a crash while restoring.
- Large restores are the most exposed, because restore runs synchronously on the JS thread (PERF-01).

### Working tree: fix verified (`wt.poc.test.ts`, 3/3 pass, real file store)

- **Disk full while staging:** the transaction rolls back and the staging folder is removed. The old vault is intact and readable.
- **Killed while moving staged files after the commit:** `files-pending` is reported. The next unlock (`settleInterruptedRestore`, run by `openDatabaseOrLock`) finishes the job: all restored documents are readable and old blobs are swept.
- **Killed while staging, before the commit** (a half-filled staging folder with the sweep marker): the next unlock keeps the old vault. The sweep only deletes blobs that no row names, and the old rows are still there.

**Not verified:** the behaviour of the real `File.moveSync` and `Directory.delete` from `expo-file-system` on device, which the fake models as atomic per file. Test on Android with a filled-up emulator disk.

## 5. VLT-01: offline brute force of the 6-digit PIN

### Execution path (identical in both trees for the cryptography)

1. `createVault` (and `changePin`) call `wrapDekWithPin`: `deriveKey(PIN, salt16, {scrypt, N=2¹⁵, r=8, p=1})`, then AES-256-GCM seals the DEK with AAD `vaultlet.dek.v1`.
2. The result is stored with `writeSecure`, i.e. **without** `requireAuthentication`.
3. On Android, `expo-secure-store`'s `AESEncryptor` generates that Keystore key with `setUserAuthenticationRequired(options.requireAuthentication)`, which is `false` here. Any code running as the app's UID can therefore decrypt the item at any time, with no user present.
4. `kdf.ts` is unchanged in the working tree, and no Keystore HMAC, StrongBox or Secure Enclave binding was added anywhere (grep across `src/` and `modules/`).
5. The working tree adds a trivial-PIN blocklist (`utils/pin.ts`). It removes a few hundred PINs from a space of 10⁶, which makes no material difference.

### Evidence (`vlt01-dump.poc.test.ts` + `vlt01-crack.js`)

1. A vault was created with PIN `731946` using the **production** KDF parameters. Exactly what the app writes to SecureStore was dumped, in both the v1 (`cbdc898`) and v2 (working tree) formats.
2. A standalone Node script, with **no app code**, used only the salt, the params and the sealed bytes. It ran scrypt on 14 threads and used the GCM tag as the wrong-PIN check, across a 20,000-PIN window.
3. Result: **in both formats the PIN was recovered and the decrypted DEK matched the real one.**
   - v1 (`cbdc898`): 11,970 guesses in 138 s, i.e. **86.6 guesses/s** on 14 threads.
   - v2 (working tree): 49.2 guesses/s. This run overlapped with other jobs on the same machine, so it understates the rate.
   - At 86.6 guesses/s, the full 10⁶ space takes **about 3.2 h** on one laptop; on average the PIN is found halfway, after **about 1.6 h**.
   - scrypt is memory-bound and scales with cores and machines, so a rented many-core server cuts this proportionally.
   - **Correction:** the audit estimated about 1.5 h for the _full_ space by extrapolating from one core; the measured full-space figure is about 3.2 h. The conclusion, hours rather than years, stands.

### Preconditions, stated precisely (this was the missing assumption)

- The attacker must be able to **run code as the app's UID on the device, once**, to decrypt the three or one SecureStore values with the app's Keystore/Keychain key. After that, everything happens off the device. Realistic routes:
  - a rooted or jailbroken device;
  - a forensic extraction agent on a phone that has been unlocked at least once since boot;
  - malware with a privilege escalation.
- **It does not affect** an attacker who only has the app's files (for example from a backup). The values are Keystore-encrypted, and `allowBackup=false`.
- The biometric copy of the DEK is **not** a weaker path. Its Keystore key requires strong biometric authentication per use, enforced in TEE/StrongBox (Android), and `.biometryCurrentSet` on iOS.
- A root attacker who catches the app **while it is unlocked** can read the DEK from memory, so PIN strength is irrelevant in that case. VLT-01 matters for a device that is seized or stolen while the **app is locked**.
- Development-variant builds are `debuggable=true` (merged debug manifest), which lets `adb run-as` act as the app's UID without root. This does not affect production builds, so it is not counted.

### Severity and release decision

- **High stands.** The cost is measured, not estimated. The product stores card PINs, bank PINs, passwords and identity documents, and the stated goal is "encrypted at rest".
- It is **not a hard blocker** in the sense of VLT-02/03/08, because it requires device-level compromise that app code can only partly mitigate. Shipping is defensible **only** if:
  1. the limitation is disclosed, for example: "a 6-digit PIN does not protect against someone with forensic tools or root access to your phone";
  2. the hardware-bound KEK, or a passphrase or longer-PIN option, is scheduled as the next release's top security item.
- If the product will promise protection against stolen or seized phones, treat VLT-01 as **release-blocking**.

## 6. False positives and corrections to the audit

- **None of the four re-verified findings was a false positive at `cbdc898`.**
- **VLT-03:** the audit underrated it. The follow-on silent corruption with a zero key in the open session was not in the original report; severity is raised.
- **VLT-02:** the audit's "additional call sites" missed the unprotected document scans and share paths (now VLT-02b) and the bypass of the wipe-after-N setting through the step-up prompt (VLT-02c, which only exists in the working tree).
- **VLT-01:** the precondition is narrowed to "code execution as the app's UID once". The audit said "Keystore/Keychain extraction", which is correct but less exact. The cost figure is now end to end against the real stored format.

## 7. Not re-verified in this pass

- VLT-04 to VLT-07 and VLT-09 to VLT-19.
  - The working tree touches VLT-04 (monotonic clock), VLT-05 (passphrase strength), VLT-06 (setting gates), VLT-07 (secure clipboard) and VLT-11 (variant).
  - These are Medium or Low, so they need a separate pass. VLT-04's fix depends on the new native `monotonic-clock` module; without it, `readMonotonicClock` silently **falls back to the wall clock** (`modules/monotonic-clock/index.ts`). The build must include it, or VLT-04 comes back.
- Everything iOS (never built).
- Device runtime behaviour of the working-tree fixes.

## 8. Reproduction results summary

| Suite                                              | Tree                                        | Result                                                                                                      |
| -------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `head.poc.test.ts` (VLT-02 ×2, VLT-08 ×1)          | `cbdc898`                                   | 3/3 pass, i.e. the bugs are present                                                                         |
| `head-vlt03.poc.test.ts` (VLT-03 ×2)               | `cbdc898`                                   | 2/2 pass, i.e. the bugs are present                                                                         |
| `wt.poc.test.ts` (VLT-02 ×6, VLT-08 ×3, VLT-03 ×2) | working tree                                | 11/11 pass, i.e. the fixes hold                                                                             |
| `vlt01-dump` + `vlt01-crack.js`                    | both                                        | PIN 731946 recovered from both formats; DEK matched; 86.6 guesses/s (v1) and 49.2 guesses/s (v2, contended) |
| `npm run typecheck`, `npm run lint`                | working tree, with `docs/audit-poc` present | typecheck exit 0, lint exit 0; app suite 27 suites, 253 tests pass (`docs/` is outside the Jest roots)      |

## 9. Follow-up fixes (2026-10-24, uncommitted)

| ID              | Fix                                                                                                                                                                                                                                                                                                                                                                                                                     | Where                                                                                                                                                                                                      | Evidence                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| VLT-02b (share) | **Fixed.** Sharing a document copy or a bundle PDF now goes through the reveal check (fingerprint, face or screen lock, or the vault PIN when the phone has no lock), the same check used to show a number. Cancelling shares nothing.                                                                                                                                                                                  | `hooks/useDocumentSharing.ts` `useShareCopy`; callers in `documents/[id]/share.tsx`, `bundles/[id]/index.tsx`                                                                                              | `hooks/__tests__/securityGates.test.ts`                    |
| VLT-02b (view)  | **Fixed.** Aadhaar, PAN and passport scans (`hideScans` in the type registry) are blurred on the Docs grid, in the detail gallery ("Tap to show", 20 s reveal) and in the edit screen's attachments. The full-screen viewer, Edit and "Share a copy" ask for the reveal check when they open, unless the scans were revealed in the last 20 s; cancelling goes back. After that check, Share doesn't ask a second time. | `components/documents/{DocumentTile,DocumentGallery,AttachmentTray,SecureImage}.tsx`, `documents/[id]/{index,edit,share,file/[fileId]}.tsx`, `hooks/useDocumentScreenGate.ts`, `stores/scanRevealStore.ts` | `securityGates.test.ts`; checked on the device (dev build) |
| VLT-02c         | **Fixed.** "Erase after 10 wrong PINs" now applies wherever the vault PIN is checked: the lock screen, the vault PIN prompt and the current PIN on Change PIN. One shared rule, plus the "N more and Vaultlet erases everything" warning on all three.                                                                                                                                                                  | `hooks/useWipeAfterFailures.ts`, `utils/pin.ts` `triesBeforeWipe`, `app/lock.tsx`, `StepUpHost.tsx`, `hooks/useStepUp.ts`, `settings/change-pin.tsx`                                                       | `securityGates.test.ts`, `utils/__tests__/pin.test.ts`     |
| VLT-02d         | **Fixed.** Lengthening the auto-lock delay or the clipboard-clear time asks for the vault PIN; shortening them does not.                                                                                                                                                                                                                                                                                                | `(tabs)/settings.tsx` `guardedRaise`                                                                                                                                                                       | Code; not covered by a UI test                             |
| VLT-03 residual | **Fixed.** Change PIN catches a failed keychain write and says the current PIN still works, instead of hanging on "saving".                                                                                                                                                                                                                                                                                             | `settings/change-pin.tsx`                                                                                                                                                                                  | Code; not covered by a UI test                             |

`npm run typecheck`, `npm run lint` and the full Jest suite pass (28 suites, 264 tests), and the `docs/audit-poc` working-tree reproductions still pass (11/11). The VLT-02b changes were checked on an Android phone (dev build); the other rows have not been checked on a device.

## 10. VLT-01 remediation (2026-10-24, uncommitted)

**Root cause:** the PIN key-encryption key was `scrypt(PIN, salt)` and nothing else. Anyone who copied the stored record off the phone could test all 10⁶ PINs on their own hardware, using the AES-GCM tag to tell right from wrong (measured: about 3.2 h on one laptop).

**Fix:** the stretched PIN now also goes through an HMAC whose key lives in the Android Keystore and can't be exported. The record version is v3.

```
stretched = scrypt(PIN, salt)
pepper    = HMAC_keystore(stretched)
KEK       = HMAC-SHA256(pepper, "vaultlet.pin.kek.v3" ‖ stretched)
```

- **Associated data:** the sealed DEK uses `vaultlet.dek.v3:android-keystore`, so a v3 record can never be opened as v2.
- **Code:** `modules/hardware-key` (Kotlin), `services/auth/pinHardware.ts`, `services/auth/vault.ts`.
- **Migration:** existing v1/v2 records move to v3 on the next successful PIN unlock. The old record stays until the new one has been written and checked.
- **No downgrade:** a v3 vault never falls back to scrypt-only on a PIN change.
- **Missing key:** if the hardware key is missing, unlock reports `hardware-key-unavailable`. It is never counted as a wrong PIN, so it can't trigger lockout or the erase-after-10 rule.

| Evidence                                                     | Result                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/services/auth/__tests__/pinHardware.test.ts` (10 tests) | Pass. The attacker's offline procedure (scrypt each guess against the stored record) **opens a v2 record with the right PIN** (the vulnerability reproduced) and **fails on a v3 record even with the right PIN**. Also covered: migration keeps the same DEK; a failed migration keeps v2 working; a missing key isn't counted; no downgrade on PIN change; a new vault falls back to v2 only if the hardware fails; wipe deletes the key. |
| The same tests against the pre-fix `vault.ts`                | 6 of 10 fail, including "v3 record cannot be opened offline", so the tests detect the bug.                                                                                                                                                                                                                                                                                                                                                  |
| Full suite, typecheck, lint, `docs/audit-poc` reproductions  | 274/274, clean, clean, 11/11.                                                                                                                                                                                                                                                                                                                                                                                                               |
| Device: Moto Edge 60 Fusion, dev build, Diagnostics          | "Hardware key: HMAC repeatable, key in TEE"; "PIN key path: hardware-bound KEK repeatable"; "PIN key protection: v3, bound to the TEE key" after a PIN unlock; a later lock plus PIN unlock from the v3 record succeeded and the record stayed v3.                                                                                                                                                                                          |

**Still open:**

- **iOS:** no implementation (no Secure Enclave binding). iOS keeps v2 records and stays vulnerable to VLT-01 until it gets its own build and module.
- **Not on-device-only, just slower:** an attacker who can run code as the app on the unlocked phone (root) can still call the Keystore key once per guess. The search then has to run on the phone itself (about 120 ms of scrypt per guess plus the Keystore call, so days rather than hours). There is no hardware attempt counter, which would need a user-authentication-bound key.
- **No StrongBox on this phone:** the key landed in the TEE, because the attempt to create it in StrongBox failed and the code fell back.
- **Old copies:** a v2 record copied before the migration can still be cracked offline. Rotating the DEK (re-encrypting the database and files) would close that; not done.
- **Unexplained first failure:** the first upgrade attempt on the device failed without a recorded reason (the error capture was added afterwards). The second attempt succeeded. Failures now show on the diagnostics row.
- **Downgrading the app** to a build without the module makes a v3 PIN record unusable (`hardware-key-unavailable`); fingerprint unlock and backups still work.
