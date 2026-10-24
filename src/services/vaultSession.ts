import {
  consumeGrant,
  createVault,
  destroyVaultKeys,
  ensureFreshInstallState,
  isVaultInitialized,
  lockVault,
  onVaultLock,
  unlockWithBiometrics,
  unlockWithPin,
  type StepUpGrant,
  type UnlockResult,
} from './auth';
import { settleInterruptedRestore } from './backup';
import { flushSensitiveClipboard } from './clipboard/secureCopy';
import { withSessionKey } from './crypto';
import {
  closeVaultDatabase,
  deleteVaultDatabase,
  openVaultDatabase,
  vaultDatabaseExists,
} from './db/client';
import { cancelAllReminders } from './notifications/scheduler';
import { deleteAllEncryptedFiles } from './storage/encryptedFileStore';
import { purgeTempFiles } from './storage/tempFiles';

/**
 * Orchestrates keys + database + files for the app session.
 * UI talks to this (via hooks), never to vault/db pieces directly.
 */
export type VaultStatus = 'needs-setup' | 'locked' | 'unlocked';

let lockHooksInstalled = false;
function installLockHooks() {
  if (lockHooksInstalled) return;
  lockHooksInstalled = true;
  onVaultLock(() => {
    closeVaultDatabase();
    purgeTempFiles();
    void flushSensitiveClipboard();
  });
}

/** Run once at app start. */
export async function bootstrapVault(): Promise<VaultStatus> {
  installLockHooks();
  await ensureFreshInstallState(vaultDatabaseExists);
  purgeTempFiles();
  return (await isVaultInitialized()) ? 'locked' : 'needs-setup';
}

async function openDatabaseOrLock(): Promise<void> {
  try {
    await withSessionKey(openVaultDatabase);
  } catch (error) {
    lockVault();
    throw error;
  }
  try {
    settleInterruptedRestore();
  } catch {
    // Left staged; the next unlock (or restore) tries again.
  }
}

export async function setupVault(pin: string): Promise<void> {
  installLockHooks();
  // A stale DB from an earlier, wiped vault would be unreadable with the new key.
  deleteVaultDatabase();
  deleteAllEncryptedFiles();
  await createVault(pin);
  await openDatabaseOrLock();
}

export async function unlockVaultWithPin(pin: string): Promise<UnlockResult> {
  const result = await unlockWithPin(pin);
  if (result.ok) await openDatabaseOrLock();
  return result;
}

export async function unlockVaultWithBiometrics(prompt?: string): Promise<UnlockResult> {
  const result = await unlockWithBiometrics(prompt);
  if (result.ok) await openDatabaseOrLock();
  return result;
}

export function lockVaultSession(): void {
  lockVault();
}

/** Erase from inside the unlocked app: needs a 'vault.erase' step-up grant. */
export async function eraseVault(grant: StepUpGrant | null): Promise<void> {
  consumeGrant(grant, 'vault.erase');
  await wipeVault();
}

/**
 * Irreversible: deletes database, files and keys. Ungated — for the lock screen's
 * "Forgot PIN" and wipe-after-N, where the PIN is by definition unavailable.
 */
export async function wipeVault(): Promise<void> {
  lockVault();
  deleteVaultDatabase();
  deleteAllEncryptedFiles();
  purgeTempFiles();
  await destroyVaultKeys();
  await cancelAllReminders().catch(() => {});
}
