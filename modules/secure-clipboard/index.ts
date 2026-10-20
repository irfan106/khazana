import { requireNativeModule } from 'expo-modules-core';

interface SecureClipboardNativeModule {
  setSensitiveStringAsync(value: string, expiresInSeconds: number): Promise<boolean>;
}

const SecureClipboard = requireNativeModule<SecureClipboardNativeModule>('SecureClipboard');

/**
 * Android: marks the clip sensitive (hidden in the clipboard preview).
 * iOS: local-only, expiring after `expiresInSeconds`.
 */
export function setSensitiveString(value: string, expiresInSeconds: number): Promise<boolean> {
  return SecureClipboard.setSensitiveStringAsync(value, expiresInSeconds);
}
