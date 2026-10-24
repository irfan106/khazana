import { wipeBytes } from './encoding';

/**
 * Holds the Data Encryption Key (DEK) for the unlocked session.
 * Module-private: the live buffer never leaves this file. Callers borrow a copy through
 * `withSessionKey`, so locking (which wipes the live key) can never zero a key that an
 * in-flight operation is still using.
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

/**
 * Runs `borrow` with a private copy of the DEK and wipes the copy afterwards (once the
 * returned promise settles, for async work). Throws VaultLockedError while locked.
 * `borrow` must not keep the key beyond its own run.
 */
export function withSessionKey<T>(borrow: (dek: Uint8Array) => T): T {
  if (!sessionDek) throw new VaultLockedError();
  const copy = new Uint8Array(sessionDek);
  let result: T;
  try {
    result = borrow(copy);
  } catch (error) {
    wipeBytes(copy);
    throw error;
  }
  if (result instanceof Promise) {
    return result.finally(() => wipeBytes(copy)) as T;
  }
  wipeBytes(copy);
  return result;
}

export function hasSessionKey(): boolean {
  return sessionDek != null;
}

export function clearSessionKey(): void {
  if (sessionDek) wipeBytes(sessionDek);
  sessionDek = null;
}
