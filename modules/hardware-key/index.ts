import { requireOptionalNativeModule } from 'expo-modules-core';

export interface HardwareKeyInfo {
  exists: boolean;
  /** In a StrongBox secure element (Android 12+ can tell). */
  strongBox: boolean;
  /** In StrongBox or the TEE, not software. */
  secureHardware: boolean;
}

interface HardwareKeyNativeModule {
  macAsync(alias: string, dataBase64: string, create: boolean): Promise<string>;
  infoAsync(alias: string): Promise<HardwareKeyInfo>;
  deleteKeyAsync(alias: string): Promise<void>;
}

// Android only. iOS, Jest and builds made before this module have no native side.
const HardwareKey = requireOptionalNativeModule<HardwareKeyNativeModule>('HardwareKey');

/** True when this build can bind keys to the phone's secure hardware. */
export function hardwareKeyAvailable(): boolean {
  return HardwareKey != null;
}

/** Code of the error `hardwareMac` rejects with when the key doesn't exist. */
export const KEY_MISSING = 'ERR_KEY_MISSING';

function native(): HardwareKeyNativeModule {
  if (!HardwareKey) throw new Error('Hardware key is not available in this build.');
  return HardwareKey;
}

/**
 * HMAC-SHA256 (base64 in, base64 out) under the non-exportable key `alias`. With
 * `create`, makes the key if needed; otherwise rejects with code KEY_MISSING.
 */
export function hardwareMac(alias: string, dataBase64: string, create: boolean): Promise<string> {
  return native().macAsync(alias, dataBase64, create);
}

export function hardwareKeyInfo(alias: string): Promise<HardwareKeyInfo> {
  return native().infoAsync(alias);
}

export function deleteHardwareKey(alias: string): Promise<void> {
  return native().deleteKeyAsync(alias);
}
