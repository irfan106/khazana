import {
  createVault,
  destroyVaultKeys,
  ensureFreshInstallState,
  isVaultInitialized,
  lockVault,
  onVaultLock,
  unlockWithBiometrics,
  unlockWithPin,
  type UnlockResult,
} from './auth';
import { flushSensitiveClipboard } from './clipboard/secureCopy';
import { requireSessionKey } from './crypto';
import { closeVaultDatabase, deleteVaultDatabase, openVaultDatabase } from './db/client';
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
  await ensureFreshInstallState();
  purgeTempFiles();
  return (await isVaultInitialized()) ? 'locked' : 'needs-setup';
}

async function openDatabaseOrLock(): Promise<void> {
  try {
    await openVaultDatabase(requireSessionKey());
  } catch (error) {
    lockVault();
    throw error;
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

/** Irreversible: deletes database, files and keys. */
export async function wipeVault(): Promise<void> {
  lockVault();
  deleteVaultDatabase();
  deleteAllEncryptedFiles();
  purgeTempFiles();
  await destroyVaultKeys();
  await cancelAllReminders().catch(() => {});
}
