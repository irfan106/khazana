import { requireNativeModule } from 'expo-modules-core';

interface SecureClipboardNativeModule {
  setSensitiveStringAsync(value: string, expiresInSeconds: number): Promise<boolean>;
  /** Missing from builds made before it was added. */
  clearSensitiveAsync?: () => Promise<boolean>;
}

const SecureClipboard = requireNativeModule<SecureClipboardNativeModule>('SecureClipboard');

/**
 * Copies `value` marked sensitive and has the OS side clear it after `expiresInSeconds`.
 * Android: hidden from the clipboard preview; a native timer clears it, even with the
 * app in the background. iOS: local-only, expiring on its own.
 */
export function setSensitiveString(value: string, expiresInSeconds: number): Promise<boolean> {
  return SecureClipboard.setSensitiveStringAsync(value, expiresInSeconds);
}

/** True when this build clears copies natively (otherwise the caller has to). */
export const clearsNatively = typeof SecureClipboard.clearSensitiveAsync === 'function';

/** Clears the last sensitive copy now, if it's still on the clipboard. */
export function clearSensitiveString(): Promise<boolean> {
  return SecureClipboard.clearSensitiveAsync?.() ?? Promise.resolve(false);
}
