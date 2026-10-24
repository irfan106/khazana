import {
  bytesToHex,
  clearSessionKey,
  DecryptionError,
  deriveKey,
  hasSessionKey,
  hexToBytes,
  type KdfParams,
  open,
  PIN_KDF_PARAMS,
  randomBytes,
  seal,
  setSessionKey,
  wipeBytes,
  withSessionKey,
} from '../crypto';
import { readMonotonicClock } from '../../../modules/monotonic-clock';
import { isTrivialPin } from '../../utils/pin';
import {
  type AttemptState,
  attemptsBeforeLockout,
  type ClockReading,
  initialAttemptState,
  parseAttemptState,
  rebaseAttemptState,
  registerFailure,
  remainingLockoutMs,
} from './lockout';
import {
  canUseBiometricSecureStore,
  deleteAllSecureKeys,
  deleteSecure,
  readBiometricSecure,
  readSecure,
  SECURE_KEYS,
  writeBiometricSecure,
  writeSecure,
} from './secureKeys';

/**
 * Vault key lifecycle (see docs/PLAN.md §5.1).
 *
 *   DEK (32 random bytes) — encrypts the database and every file.
 *   PIN path:        KEK = scrypt(PIN, salt) → DEK sealed with KEK.
 *   Biometric path:  DEK stored behind Face ID / fingerprint in the Keychain / Keystore.
 *
 * A wrong PIN fails AES-GCM authentication — no PIN hash is stored anywhere.
 */

const DEK_AAD = 'vaultlet.dek.v1';
const DEK_LENGTH = 32;
export const PIN_LENGTH = 6;

/** Stored KDF params outside these bounds are refused (no downgrade, no memory bomb). */
const MIN_PIN_KDF_N = 2 ** 10;
const MAX_PIN_KDF_N = 2 ** 20;

export type UnlockFailure =
  | {
      ok: false;
      reason: 'wrong-pin';
      attemptsLeft: number;
      lockedForMs: number;
      /** Consecutive wrong PINs so far (drives the optional wipe-after-N setting). */
      failed: number;
    }
  | { ok: false; reason: 'locked-out'; lockedForMs: number }
  | { ok: false; reason: 'not-initialized' }
  | { ok: false; reason: 'biometric-unavailable' }
  | { ok: false; reason: 'biometric-invalidated' }
  | { ok: false; reason: 'biometric-cancelled' };

export type UnlockResult = { ok: true } | UnlockFailure;

type Listener = () => void;
const lockListeners = new Set<Listener>();

/** Runs on every lock (close DB, purge temp files, clear caches…). */
export function onVaultLock(listener: Listener): () => void {
  lockListeners.add(listener);
  return () => lockListeners.delete(listener);
}

export function assertValidPin(pin: string): void {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) {
    throw new Error(`PIN must be exactly ${PIN_LENGTH} digits.`);
  }
}

/** A PIN being set (new vault, PIN change): valid, and not one that's easy to guess. */
export function assertAcceptableNewPin(pin: string): void {
  assertValidPin(pin);
  if (isTrivialPin(pin)) throw new Error('PIN is too easy to guess.');
}

/** The PIN back-off runs on this clock (see lockout.ts). */
export const readVaultClock = (): ClockReading => readMonotonicClock();

/** Stored attempt state, with a pause from an earlier boot re-anchored to this one. */
async function readAttempts(clock: ClockReading): Promise<AttemptState> {
  const stored = parseAttemptState(await readSecure(SECURE_KEYS.pinAttempts));
  const rebased = rebaseAttemptState(stored, clock);
  if (rebased !== stored) await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(rebased));
  return rebased;
}

/** The PIN-wrapped DEK, stored as one SecureStore item (`SECURE_KEYS.pinWrap`). */
interface PinWrapRecord {
  v: 2;
  salt: string;
  kdf: KdfParams;
  wrapped: string;
}

function parseKdf(value: unknown): KdfParams {
  const kdf = value as Partial<KdfParams> | null;
  const n = Number(kdf?.N);
  if (
    kdf?.algorithm !== 'scrypt' ||
    !Number.isInteger(n) ||
    n < MIN_PIN_KDF_N ||
    n > MAX_PIN_KDF_N ||
    (n & (n - 1)) !== 0 ||
    kdf.r !== 8 ||
    kdf.p !== 1
  ) {
    throw new Error('Stored PIN key parameters are invalid.');
  }
  return { algorithm: 'scrypt', N: n, r: 8, p: 1 };
}

const HEX = /^[0-9a-f]+$/i;

function parsePinRecord(json: string): PinWrapRecord {
  const raw = JSON.parse(json) as Partial<PinWrapRecord>;
  if (
    raw.v !== 2 ||
    typeof raw.salt !== 'string' ||
    !HEX.test(raw.salt) ||
    typeof raw.wrapped !== 'string' ||
    !HEX.test(raw.wrapped)
  ) {
    throw new Error('Stored PIN record is invalid.');
  }
  return { v: 2, salt: raw.salt, kdf: parseKdf(raw.kdf), wrapped: raw.wrapped };
}

type StoredPin = { record: PinWrapRecord; legacy: boolean };

/** The current PIN record — the v2 item, or the three v1 items repackaged. */
async function readPinRecord(): Promise<StoredPin | null> {
  const json = await readSecure(SECURE_KEYS.pinWrap);
  if (json) return { record: parsePinRecord(json), legacy: false };

  const [salt, kdfJson, wrapped] = await Promise.all([
    readSecure(SECURE_KEYS.pinSalt),
    readSecure(SECURE_KEYS.pinKdf),
    readSecure(SECURE_KEYS.dekPinWrapped),
  ]);
  if (!salt || !wrapped) return null;
  const kdf = kdfJson ? (JSON.parse(kdfJson) as unknown) : PIN_KDF_PARAMS;
  const record = parsePinRecord(JSON.stringify({ v: 2, salt, kdf, wrapped }));
  return { record, legacy: true };
}

async function deleteLegacyPinItems(): Promise<void> {
  await Promise.all(
    [SECURE_KEYS.pinSalt, SECURE_KEYS.pinKdf, SECURE_KEYS.dekPinWrapped].map((key) =>
      deleteSecure(key).catch(() => {}),
    ),
  );
}

/** Writes the record in one item, checks it landed intact, then drops any v1 items. */
async function storePinRecord(record: PinWrapRecord): Promise<void> {
  const json = JSON.stringify(record);
  await writeSecure(SECURE_KEYS.pinWrap, json);
  if ((await readSecure(SECURE_KEYS.pinWrap)) !== json) {
    throw new Error('Could not save the PIN. Try again.');
  }
  await deleteLegacyPinItems();
}

/**
 * Seals `dek` under `pin` and stores it. The new wrap is opened again in memory before
 * it is written, so a bad wrap can never replace a good one.
 */
async function wrapDekWithPin(dek: Uint8Array, pin: string): Promise<void> {
  const salt = randomBytes(16);
  const kek = await deriveKey(pin, salt, PIN_KDF_PARAMS);
  let record: PinWrapRecord;
  try {
    const wrapped = seal(kek, dek, DEK_AAD);
    const check = open(kek, wrapped, DEK_AAD);
    const same = check.length === dek.length && check.every((byte, i) => byte === dek[i]);
    wipeBytes(check);
    if (!same) throw new Error('PIN wrap check failed.');
    record = { v: 2, salt: bytesToHex(salt), kdf: PIN_KDF_PARAMS, wrapped: bytesToHex(wrapped) };
  } finally {
    wipeBytes(kek);
  }
  await storePinRecord(record);
}

async function unwrapDek(record: PinWrapRecord, pin: string): Promise<Uint8Array | null> {
  const kek = await deriveKey(pin, hexToBytes(record.salt), record.kdf);
  try {
    return open(kek, hexToBytes(record.wrapped), DEK_AAD);
  } catch (error) {
    if (error instanceof DecryptionError) return null;
    throw error;
  } finally {
    wipeBytes(kek);
  }
}

export async function isVaultInitialized(): Promise<boolean> {
  if ((await readSecure(SECURE_KEYS.pinWrap)) != null) return true;
  return (await readSecure(SECURE_KEYS.dekPinWrapped)) != null;
}

export function isUnlocked(): boolean {
  return hasSessionKey();
}

/** First-run setup: creates the DEK, seals it with the PIN, unlocks the session. */
export async function createVault(pin: string): Promise<void> {
  assertAcceptableNewPin(pin);
  if (await isVaultInitialized()) {
    throw new Error('Vault already exists.');
  }
  const dek = randomBytes(DEK_LENGTH);
  try {
    await wrapDekWithPin(dek, pin);
    await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(initialAttemptState));
    setSessionKey(dek);
  } finally {
    wipeBytes(dek);
  }
}

export async function getLockoutRemainingMs(clock = readVaultClock()): Promise<number> {
  return remainingLockoutMs(await readAttempts(clock), clock);
}

type PinCheck = { ok: true; dek: Uint8Array } | UnlockFailure;

/**
 * Checks `pin` under the attempt back-off and returns the caller's own copy of the DEK
 * (the caller wipes it). Moves a v1 PIN record to the v2 layout on success.
 */
async function checkPin(pin: string, clock: ClockReading): Promise<PinCheck> {
  const stored = await readPinRecord();
  if (!stored) return { ok: false, reason: 'not-initialized' };

  const attempts = await readAttempts(clock);
  const lockedForMs = remainingLockoutMs(attempts, clock);
  if (lockedForMs > 0) return { ok: false, reason: 'locked-out', lockedForMs };

  const dek = await unwrapDek(stored.record, pin);
  if (!dek) {
    const next = registerFailure(attempts, clock);
    await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(next));
    return {
      ok: false,
      reason: 'wrong-pin',
      attemptsLeft: attemptsBeforeLockout(next),
      lockedForMs: remainingLockoutMs(next, clock),
      failed: next.failed,
    };
  }

  try {
    await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(initialAttemptState));
    // Same salt and sealed key, now in one item. Best effort: v1 keeps working.
    if (stored.legacy) await storePinRecord(stored.record).catch(() => {});
  } catch (error) {
    wipeBytes(dek);
    throw error;
  }
  return { ok: true, dek };
}

export async function unlockWithPin(pin: string, clock = readVaultClock()): Promise<UnlockResult> {
  const result = await checkPin(pin, clock);
  if (!result.ok) return result;
  try {
    setSessionKey(result.dek);
    return { ok: true };
  } finally {
    wipeBytes(result.dek);
  }
}

/**
 * Checks the vault PIN without touching the session (step-up before sensitive actions).
 * Wrong PINs count toward the same back-off as the lock screen.
 */
export async function verifyVaultPin(
  pin: string,
  clock = readVaultClock(),
): Promise<{ ok: true } | UnlockFailure> {
  const result = await checkPin(pin, clock);
  if (!result.ok) return result;
  wipeBytes(result.dek);
  return { ok: true };
}

export async function isBiometricUnlockEnabled(): Promise<boolean> {
  return (await readSecure(SECURE_KEYS.biometricEnabled)) === '1';
}

/** Stores a biometric-gated copy of the DEK. Vault must be unlocked. */
export async function enableBiometricUnlock(prompt = 'Enable biometric unlock'): Promise<boolean> {
  if (!canUseBiometricSecureStore()) return false;
  const dekHex = withSessionKey(bytesToHex);
  await writeBiometricSecure(SECURE_KEYS.dekBiometric, dekHex, prompt);
  await writeSecure(SECURE_KEYS.biometricEnabled, '1');
  return true;
}

export async function disableBiometricUnlock(): Promise<void> {
  await deleteSecure(SECURE_KEYS.dekBiometric).catch(() => {});
  await deleteSecure(SECURE_KEYS.biometricEnabled).catch(() => {});
}

export async function unlockWithBiometrics(prompt = 'Unlock Vaultlet'): Promise<UnlockResult> {
  if (!(await isBiometricUnlockEnabled())) return { ok: false, reason: 'biometric-unavailable' };

  let dekHex: string | null;
  try {
    dekHex = await readBiometricSecure(SECURE_KEYS.dekBiometric, prompt);
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (message.includes('invalidat') || message.includes('permanently')) {
      // Biometric enrolment changed (e.g. new fingerprint): the OS destroyed the key.
      await disableBiometricUnlock();
      return { ok: false, reason: 'biometric-invalidated' };
    }
    return { ok: false, reason: 'biometric-cancelled' };
  }

  if (!dekHex) {
    await disableBiometricUnlock();
    return { ok: false, reason: 'biometric-invalidated' };
  }

  const dek = hexToBytes(dekHex);
  try {
    setSessionKey(dek);
    await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(initialAttemptState));
    return { ok: true };
  } finally {
    wipeBytes(dek);
  }
}

/**
 * Re-seals the same DEK under a new PIN — no data re-encryption needed. Works on its
 * own copy of the DEK (from the current PIN), so locking mid-way can't corrupt it, and
 * the new record replaces the old one in a single write.
 */
export async function changePin(
  currentPin: string,
  nextPin: string,
  clock = readVaultClock(),
): Promise<UnlockResult> {
  assertAcceptableNewPin(nextPin);
  const result = await checkPin(currentPin, clock);
  if (!result.ok) return result;
  try {
    await wrapDekWithPin(result.dek, nextPin);
    return { ok: true };
  } finally {
    wipeBytes(result.dek);
  }
}

export function lockVault(): void {
  for (const listener of lockListeners) {
    try {
      listener();
    } catch {
      // A failing cleanup must never keep the vault unlocked.
    }
  }
  clearSessionKey();
}

/** Irreversible: forgets every key. Callers delete the DB + files via lock listeners / storage. */
export async function destroyVaultKeys(): Promise<void> {
  lockVault();
  await deleteAllSecureKeys();
}
