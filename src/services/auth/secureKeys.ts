import * as SecureStore from 'expo-secure-store';

/** Keychain / Keystore item names. Versioned so the layout can migrate later. */
export const SECURE_KEYS = {
  /**
   * The PIN-wrapped DEK as one record (JSON: salt, KDF params, sealed DEK), so a PIN
   * change is a single atomic write.
   */
  pinWrap: 'vaultlet.v2.pin',
  /** v1 layout: the same three values as separate items. Migrated on the next unlock. */
  pinSalt: 'vaultlet.v1.pin.salt',
  pinKdf: 'vaultlet.v1.pin.kdf',
  dekPinWrapped: 'vaultlet.v1.dek.pin',
  /** DEK stored behind biometric authentication (hex). */
  dekBiometric: 'vaultlet.v1.dek.bio',
  /** '1' when biometric unlock is enabled — readable without a prompt. */
  biometricEnabled: 'vaultlet.v1.bio.enabled',
  /** Failed-attempt counter + lockout deadline (JSON). */
  pinAttempts: 'vaultlet.v1.pin.attempts',
} as const;

/** Never leaves the device, unreadable while the device is locked. */
const baseOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export function readSecure(key: string): Promise<string | null> {
  return SecureStore.getItemAsync(key, baseOptions);
}

export function writeSecure(key: string, value: string): Promise<void> {
  return SecureStore.setItemAsync(key, value, baseOptions);
}

export function deleteSecure(key: string): Promise<void> {
  return SecureStore.deleteItemAsync(key, baseOptions);
}

/** Read/write gated by Face ID / fingerprint (prompts the user). */
export function readBiometricSecure(key: string, prompt: string): Promise<string | null> {
  return SecureStore.getItemAsync(key, {
    ...baseOptions,
    requireAuthentication: true,
    authenticationPrompt: prompt,
  });
}

export function writeBiometricSecure(key: string, value: string, prompt: string): Promise<void> {
  return SecureStore.setItemAsync(key, value, {
    ...baseOptions,
    requireAuthentication: true,
    authenticationPrompt: prompt,
  });
}

export function canUseBiometricSecureStore(): boolean {
  return SecureStore.canUseBiometricAuthentication();
}

export async function deleteAllSecureKeys(): Promise<void> {
  await Promise.all(Object.values(SECURE_KEYS).map((key) => deleteSecure(key).catch(() => {})));
}
