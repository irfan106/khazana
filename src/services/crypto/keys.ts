import { wipeBytes } from './encoding';

/**
 * Holds the Data Encryption Key (DEK) for the unlocked session.
 * Module-private: never exported raw to UI, never stored in zustand, never logged.
 */
let sessionDek: Uint8Array | null = null;

export class VaultLockedError extends Error {
  constructor() {
    super('Vault is locked.');
    this.name = 'VaultLockedError';
  }
}

export function setSessionKey(dek: Uint8Array): void {
  clearSessionKey();
  sessionDek = new Uint8Array(dek);
}

/** Returns the live DEK. Callers must not retain it beyond the current operation. */
export function requireSessionKey(): Uint8Array {
  if (!sessionDek) throw new VaultLockedError();
  return sessionDek;
}

export function hasSessionKey(): boolean {
  return sessionDek != null;
}

export function clearSessionKey(): void {
  if (sessionDek) wipeBytes(sessionDek);
  sessionDek = null;
}
