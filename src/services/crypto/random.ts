import QuickCrypto from 'react-native-quick-crypto';

/** Cryptographically secure random bytes (native CSPRNG). */
export function randomBytes(length: number): Uint8Array {
  return new Uint8Array(QuickCrypto.randomBytes(length));
}

/** RFC 4122 v4 UUID. */
export function randomId(): string {
  return QuickCrypto.randomUUID();
}
