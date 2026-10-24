import {
  bytesToHex,
  clearSessionKey,
  DecryptionError,
  deriveKey,
  hasSessionKey,
  hexToBytes,
  open,
  randomBytes,
  seal,
  setSessionKey,
  utf8ToBytes,
  bytesToUtf8,
  VaultLockedError,
  withSessionKey,
} from '@/services/crypto';

const FAST_KDF = { algorithm: 'scrypt', N: 2 ** 10, r: 8, p: 1 } as const;

describe('aes seal/open', () => {
  const key = randomBytes(32);
  const message = utf8ToBytes('4111 1111 1111 1111');

  it('round-trips plaintext', () => {
    const sealed = seal(key, message);
    expect(bytesToUtf8(open(key, sealed))).toBe('4111 1111 1111 1111');
  });

  it('produces a fresh IV every time', () => {
    expect(bytesToHex(seal(key, message))).not.toBe(bytesToHex(seal(key, message)));
  });

  it('does not contain the plaintext', () => {
    const sealed = seal(key, message);
    expect(bytesToHex(sealed)).not.toContain(bytesToHex(message));
  });

  it('rejects a wrong key', () => {
    const sealed = seal(key, message);
    expect(() => open(randomBytes(32), sealed)).toThrow(DecryptionError);
  });

  it('rejects tampered ciphertext', () => {
    const sealed = seal(key, message);
    sealed[20] = (sealed[20] ?? 0) ^ 0xff;
    expect(() => open(key, sealed)).toThrow(DecryptionError);
  });

  it('binds associated data', () => {
    const sealed = seal(key, message, 'file-a');
    expect(bytesToUtf8(open(key, sealed, 'file-a'))).toBe('4111 1111 1111 1111');
    expect(() => open(key, sealed, 'file-b')).toThrow(DecryptionError);
    expect(() => open(key, sealed)).toThrow(DecryptionError);
  });

  it('rejects malformed input and bad key sizes', () => {
    expect(() => open(key, new Uint8Array(5))).toThrow(DecryptionError);
    expect(() => seal(randomBytes(16), message)).toThrow('AES key must be 32 bytes.');
  });

  it('handles empty payloads', () => {
    expect(open(key, seal(key, new Uint8Array(0)))).toHaveLength(0);
  });
});

describe('deriveKey', () => {
  const salt = randomBytes(16);

  it('is deterministic for the same secret + salt', async () => {
    const a = await deriveKey('123456', salt, FAST_KDF);
    const b = await deriveKey('123456', salt, FAST_KDF);
    expect(bytesToHex(a)).toBe(bytesToHex(b));
    expect(a).toHaveLength(32);
  });

  it('differs for different secrets or salts', async () => {
    const base = bytesToHex(await deriveKey('123456', salt, FAST_KDF));
    expect(bytesToHex(await deriveKey('123457', salt, FAST_KDF))).not.toBe(base);
    expect(bytesToHex(await deriveKey('123456', randomBytes(16), FAST_KDF))).not.toBe(base);
  });
});

describe('encoding', () => {
  it('round-trips hex', () => {
    const bytes = randomBytes(24);
    expect(bytesToHex(hexToBytes(bytesToHex(bytes)))).toBe(bytesToHex(bytes));
  });

  it('rejects invalid hex', () => {
    expect(() => hexToBytes('abc')).toThrow('Invalid hex string.');
    expect(() => hexToBytes('zz')).toThrow('Invalid hex string.');
  });
});

describe('session key', () => {
  afterEach(clearSessionKey);

  it('throws while locked', () => {
    expect(hasSessionKey()).toBe(false);
    expect(() => withSessionKey(() => 1)).toThrow(VaultLockedError);
  });

  it('stores its own copy of the key', () => {
    const dek = randomBytes(32);
    const hex = bytesToHex(dek);
    setSessionKey(dek);
    dek.fill(0);
    expect(withSessionKey(bytesToHex)).toBe(hex);
    clearSessionKey();
    expect(hasSessionKey()).toBe(false);
  });

  it('lends a copy that is wiped after use', () => {
    setSessionKey(randomBytes(32));
    let lent: Uint8Array | null = null;
    withSessionKey((key) => {
      lent = key;
    });
    expect(Array.from(lent!).every((byte) => byte === 0)).toBe(true);
    // The session key itself is untouched.
    expect(withSessionKey((key) => key.some((byte) => byte !== 0))).toBe(true);
  });

  it('wipes the copy if the callback throws', () => {
    setSessionKey(randomBytes(32));
    let lent: Uint8Array | null = null;
    expect(() =>
      withSessionKey((key) => {
        lent = key;
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(Array.from(lent!).every((byte) => byte === 0)).toBe(true);
  });

  it('keeps an async borrower copy intact when the vault locks mid-way', async () => {
    const dek = randomBytes(32);
    const hex = bytesToHex(dek);
    setSessionKey(dek);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let lent: Uint8Array | null = null;
    const work = withSessionKey(async (key) => {
      lent = key;
      await gate;
      return bytesToHex(key);
    });
    clearSessionKey(); // locked while the borrower is waiting
    release();
    expect(await work).toBe(hex);
    expect(Array.from(lent!).every((byte) => byte === 0)).toBe(true);
  });
});
