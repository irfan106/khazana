import QuickCrypto from 'react-native-quick-crypto';

import { utf8ToBytes } from './encoding';

export interface KdfParams {
  algorithm: 'scrypt';
  /** CPU/memory cost (power of two). */
  N: number;
  r: number;
  p: number;
}

/**
 * PIN → key-encryption-key. ~32 MB memory per guess makes offline brute force of a
 * 6-digit PIN expensive; the attempt back-off guards the online path.
 * Params are stored with the wrapped key so they can be raised later without breaking unlock.
 */
export const PIN_KDF_PARAMS: KdfParams = { algorithm: 'scrypt', N: 2 ** 15, r: 8, p: 1 };

/** Backup passphrases are typed rarely — afford a heavier cost. */
export const BACKUP_KDF_PARAMS: KdfParams = { algorithm: 'scrypt', N: 2 ** 16, r: 8, p: 1 };

/** HMAC-SHA256(key, data). */
export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const { Buffer } = QuickCrypto;
  return new Uint8Array(
    QuickCrypto.createHmac('sha256', Buffer.from(key)).update(Buffer.from(data)).digest(),
  );
}

export function deriveKey(
  secret: string,
  salt: Uint8Array,
  params: KdfParams,
  keyLength = 32,
): Promise<Uint8Array> {
  const { Buffer } = QuickCrypto;
  // scrypt needs 128·N·r bytes; give headroom over Node's 32 MiB default.
  const maxmem = 256 * params.N * params.r;
  return new Promise((resolve, reject) => {
    QuickCrypto.scrypt(
      Buffer.from(utf8ToBytes(secret.normalize('NFKC'))),
      Buffer.from(salt),
      keyLength,
      { N: params.N, r: params.r, p: params.p, maxmem },
      (error, derived) => {
        if (error || !derived) reject(error ?? new Error('Key derivation failed.'));
        else resolve(new Uint8Array(derived));
      },
    );
  });
}
