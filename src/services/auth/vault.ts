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
  requireSessionKey,
  seal,
  setSessionKey,
  wipeBytes,
} from '../crypto';
import {
  attemptsBeforeLockout,
  initialAttemptState,
  parseAttemptState,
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

export async function isVaultInitialized(): Promise<boolean> {
  return (await readSecure(SECURE_KEYS.dekPinWrapped)) != null;
}

export function isUnlocked(): boolean {
  return hasSessionKey();
}

async function wrapDekWithPin(dek: Uint8Array, pin: string): Promise<void> {
  const salt = randomBytes(16);
  const kek = await deriveKey(pin, salt, PIN_KDF_PARAMS);
  try {
    const wrapped = seal(kek, dek, DEK_AAD);
    await writeSecure(SECURE_KEYS.pinSalt, bytesToHex(salt));
    await writeSecure(SECURE_KEYS.pinKdf, JSON.stringify(PIN_KDF_PARAMS));
    await writeSecure(SECURE_KEYS.dekPinWrapped, bytesToHex(wrapped));
  } finally {
    wipeBytes(kek);
  }
}

async function unwrapDekWithPin(pin: string): Promise<Uint8Array | null> {
  const [saltHex, kdfJson, wrappedHex] = await Promise.all([
    readSecure(SECURE_KEYS.pinSalt),
    readSecure(SECURE_KEYS.pinKdf),
    readSecure(SECURE_KEYS.dekPinWrapped),
  ]);
  if (!saltHex || !wrappedHex) return null;
  const params: KdfParams = kdfJson ? (JSON.parse(kdfJson) as KdfParams) : PIN_KDF_PARAMS;
  const kek = await deriveKey(pin, hexToBytes(saltHex), params);
  try {
    return open(kek, hexToBytes(wrappedHex), DEK_AAD);
  } finally {
    wipeBytes(kek);
  }
}

/** First-run setup: creates the DEK, seals it with the PIN, unlocks the session. */
export async function createVault(pin: string): Promise<void> {
  assertValidPin(pin);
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

export async function getLockoutRemainingMs(now = Date.now()): Promise<number> {
  return remainingLockoutMs(parseAttemptState(await readSecure(SECURE_KEYS.pinAttempts)), now);
}

export async function unlockWithPin(pin: string, now = Date.now()): Promise<UnlockResult> {
  if (!(await isVaultInitialized())) return { ok: false, reason: 'not-initialized' };

  const attempts = parseAttemptState(await readSecure(SECURE_KEYS.pinAttempts));
  const lockedForMs = remainingLockoutMs(attempts, now);
  if (lockedForMs > 0) return { ok: false, reason: 'locked-out', lockedForMs };

  let dek: Uint8Array | null = null;
  try {
    dek = await unwrapDekWithPin(pin);
  } catch (error) {
    if (!(error instanceof DecryptionError)) throw error;
  }

  if (!dek) {
    const next = registerFailure(attempts, now);
    await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(next));
    return {
      ok: false,
      reason: 'wrong-pin',
      attemptsLeft: attemptsBeforeLockout(next),
      lockedForMs: remainingLockoutMs(next, now),
      failed: next.failed,
    };
  }

  try {
    setSessionKey(dek);
    await writeSecure(SECURE_KEYS.pinAttempts, JSON.stringify(initialAttemptState));
    return { ok: true };
  } finally {
    wipeBytes(dek);
  }
}

export async function isBiometricUnlockEnabled(): Promise<boolean> {
  return (await readSecure(SECURE_KEYS.biometricEnabled)) === '1';
}

/** Stores a biometric-gated copy of the DEK. Vault must be unlocked. */
export async function enableBiometricUnlock(prompt = 'Enable biometric unlock'): Promise<boolean> {
  if (!canUseBiometricSecureStore()) return false;
  const dek = requireSessionKey();
  await writeBiometricSecure(SECURE_KEYS.dekBiometric, bytesToHex(dek), prompt);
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

/** Re-seals the same DEK under a new PIN — no data re-encryption needed. */
export async function changePin(currentPin: string, nextPin: string): Promise<UnlockResult> {
  assertValidPin(nextPin);
  const result = await unlockWithPin(currentPin);
  if (!result.ok) return result;
  await wrapDekWithPin(requireSessionKey(), nextPin);
  return { ok: true };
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
