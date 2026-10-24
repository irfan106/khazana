import {
  deleteHardwareKey,
  hardwareKeyAvailable,
  hardwareKeyInfo,
  type HardwareKeyInfo,
  hardwareMac,
} from '../../../modules/hardware-key';
import {
  base64ToBytes,
  bytesToBase64,
  concatBytes,
  hmacSha256,
  utf8ToBytes,
  wipeBytes,
} from '../crypto';

/**
 * Binds the PIN key to this phone's secure hardware (VLT-01).
 *
 * scrypt alone lets anyone who copies the wrapped DEK off the phone try all 10⁶ PINs on
 * their own computer. Here the stretched PIN also goes through HMAC with a key that
 * lives in the Android Keystore (StrongBox / TEE) and can't be exported:
 *
 *   stretched = scrypt(PIN, salt)
 *   pepper    = HMAC_keystore(stretched)
 *   KEK       = HMAC-SHA256(pepper, "vaultlet.pin.kek.v3" ‖ stretched)
 *
 * so every guess needs a call into this phone's hardware. Android only for now; other
 * platforms keep the scrypt-only (v2) wrap.
 */

/** Which hardware a v3 PIN record is bound to. */
export type PinHardware = 'android-keystore';

/** Keystore alias of the key every PIN check goes through. */
export const PIN_HARDWARE_ALIAS = 'vaultlet.pin.hw.v1';
const KEK_INFO = 'vaultlet.pin.kek.v3';

/** The hardware key couldn't be used (missing, or the Keystore failed). Not a wrong PIN. */
export class PinHardwareUnavailableError extends Error {
  constructor(cause?: unknown) {
    super('The secure hardware key for the PIN is not available.');
    this.name = 'PinHardwareUnavailableError';
    this.cause = cause;
  }
}

/** The hardware new PIN records should be bound to on this build, if any. */
export function pinHardwareKind(): PinHardware | null {
  return hardwareKeyAvailable() ? 'android-keystore' : null;
}

async function pepperFor(stretched: Uint8Array, create: boolean): Promise<Uint8Array> {
  if (!hardwareKeyAvailable()) throw new PinHardwareUnavailableError();
  try {
    // Base64 strings can't be wiped, but neither half is enough without the other and
    // the hardware key (and an attacker reading memory while unlocked has the DEK anyway).
    return base64ToBytes(await hardwareMac(PIN_HARDWARE_ALIAS, bytesToBase64(stretched), create));
  } catch (error) {
    throw new PinHardwareUnavailableError(error);
  }
}

function kekFrom(pepper: Uint8Array, stretched: Uint8Array): Uint8Array {
  const input = concatBytes(utf8ToBytes(KEK_INFO), stretched);
  try {
    return hmacSha256(pepper, input);
  } finally {
    wipeBytes(input);
  }
}

/** KEK for an existing record. Never creates the hardware key: a missing key throws. */
export async function hardwareKek(stretched: Uint8Array): Promise<Uint8Array> {
  const pepper = await pepperFor(stretched, false);
  try {
    return kekFrom(pepper, stretched);
  } finally {
    wipeBytes(pepper);
  }
}

/**
 * KEK for a new record: creates the hardware key if needed, then asks it again without
 * creating, and refuses unless both answers match — so a record is only ever written
 * if the key exists and gives the same answer it will give at unlock.
 */
export async function newHardwareKek(stretched: Uint8Array): Promise<Uint8Array> {
  const first = await pepperFor(stretched, true);
  const second = await pepperFor(stretched, false);
  try {
    const same = first.length === second.length && first.every((byte, i) => byte === second[i]);
    if (!same) throw new PinHardwareUnavailableError(new Error('Hardware key answers differ.'));
    return kekFrom(first, stretched);
  } finally {
    wipeBytes(first);
    wipeBytes(second);
  }
}

/** Where the PIN's hardware key lives (diagnostics). Null when this build has none. */
export async function pinHardwareInfo(): Promise<HardwareKeyInfo | null> {
  if (!hardwareKeyAvailable()) return null;
  return hardwareKeyInfo(PIN_HARDWARE_ALIAS);
}

/** On wipe: the next vault gets a fresh key. Best effort. */
export async function deletePinHardwareKey(): Promise<void> {
  if (!hardwareKeyAvailable()) return;
  await deleteHardwareKey(PIN_HARDWARE_ALIAS).catch(() => {});
}
