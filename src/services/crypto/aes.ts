import QuickCrypto from 'react-native-quick-crypto';

import { concatBytes, utf8ToBytes } from './encoding';
import { randomBytes } from './random';

const { Buffer } = QuickCrypto;

/**
 * Sealed box format (AES-256-GCM):
 *   [version:1][iv:12][ciphertext:n][tag:16]
 * `aad` (associated data) is authenticated but not stored — the caller must pass
 * the same value to open the box (e.g. a file id, so blobs can't be swapped).
 */
const FORMAT_VERSION = 1;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
export const KEY_LENGTH = 32;
const HEADER_LENGTH = 1 + IV_LENGTH;

export class DecryptionError extends Error {
  constructor(message = 'Decryption failed: wrong key or tampered data.') {
    super(message);
    this.name = 'DecryptionError';
  }
}

function assertKey(key: Uint8Array) {
  if (key.length !== KEY_LENGTH) {
    throw new Error(`AES key must be ${KEY_LENGTH} bytes.`);
  }
}

export function seal(key: Uint8Array, plaintext: Uint8Array, aad?: string): Uint8Array {
  assertKey(key);
  const iv = randomBytes(IV_LENGTH);
  const cipher = QuickCrypto.createCipheriv('aes-256-gcm', Buffer.from(key), Buffer.from(iv), {
    authTagLength: TAG_LENGTH,
  });
  if (aad != null) cipher.setAAD(Buffer.from(utf8ToBytes(aad)));
  const head = cipher.update(Buffer.from(plaintext));
  const tail = cipher.final();
  const tag = cipher.getAuthTag();
  return concatBytes(
    new Uint8Array([FORMAT_VERSION]),
    iv,
    new Uint8Array(head),
    new Uint8Array(tail),
    new Uint8Array(tag),
  );
}

export function open(key: Uint8Array, sealed: Uint8Array, aad?: string): Uint8Array {
  assertKey(key);
  if (sealed.length < HEADER_LENGTH + TAG_LENGTH || sealed[0] !== FORMAT_VERSION) {
    throw new DecryptionError('Unrecognised sealed data format.');
  }
  const iv = sealed.subarray(1, HEADER_LENGTH);
  const ciphertext = sealed.subarray(HEADER_LENGTH, sealed.length - TAG_LENGTH);
  const tag = sealed.subarray(sealed.length - TAG_LENGTH);

  try {
    const decipher = QuickCrypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(key),
      Buffer.from(iv),
      { authTagLength: TAG_LENGTH },
    );
    if (aad != null) decipher.setAAD(Buffer.from(utf8ToBytes(aad)));
    decipher.setAuthTag(Buffer.from(tag));
    const head = decipher.update(Buffer.from(ciphertext));
    const tail = decipher.final();
    return concatBytes(new Uint8Array(head), new Uint8Array(tail));
  } catch {
    throw new DecryptionError();
  }
}
