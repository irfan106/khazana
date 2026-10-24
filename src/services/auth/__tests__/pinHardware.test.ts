/**
 * @jest-environment node
 */
import {
  bytesToHex,
  DecryptionError,
  deriveKey,
  hexToBytes,
  type KdfParams,
  open,
  withSessionKey,
} from '@/services/crypto';

// In-memory Keychain (as in vault.test.ts).
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
}));

// Stand-in for the Android Keystore HMAC key: a secret that never leaves this mock,
// like a key that never leaves the phone's secure hardware.
const mockHw = {
  available: true,
  keys: new Map<string, Buffer>(),
  failNextCreate: false,
  nondeterministic: false,
};
jest.mock('../../../../modules/hardware-key', () => {
  const crypto = jest.requireActual('crypto');
  return {
    KEY_MISSING: 'ERR_KEY_MISSING',
    hardwareKeyAvailable: () => mockHw.available,
    hardwareMac: async (alias: string, dataBase64: string, create: boolean) => {
      if (create && mockHw.failNextCreate) {
        mockHw.failNextCreate = false;
        throw new Error('Keystore failure');
      }
      let key = mockHw.keys.get(alias);
      if (!key) {
        if (!create) throw Object.assign(new Error('missing'), { code: 'ERR_KEY_MISSING' });
        key = crypto.randomBytes(32) as Buffer;
        mockHw.keys.set(alias, key);
      }
      const mac = crypto.createHmac('sha256', key).update(Buffer.from(dataBase64, 'base64'));
      if (mockHw.nondeterministic) mac.update(crypto.randomBytes(1));
      return mac.digest('base64');
    },
    hardwareKeyInfo: async (alias: string) => ({
      exists: mockHw.keys.has(alias),
      strongBox: true,
      secureHardware: true,
    }),
    deleteHardwareKey: async (alias: string) => {
      mockHw.keys.delete(alias);
    },
  };
});

// Keep tests fast: cheap scrypt params (production uses N = 2^15).
jest.mock('@/services/crypto/kdf', () => {
  const actual = jest.requireActual('@/services/crypto/kdf');
  return { ...actual, PIN_KDF_PARAMS: { algorithm: 'scrypt', N: 1024, r: 8, p: 1 } };
});

// eslint-disable-next-line import/first
import * as vault from '@/services/auth/vault';

const PIN = '482915';
const NEXT = '730194';
const RECORD = 'vaultlet.v2.pin';

const record = () =>
  JSON.parse(mockStore.get(RECORD)!) as {
    v: number;
    salt: string;
    kdf: KdfParams;
    wrapped: string;
    hw?: string;
  };

const failedAttempts = () => JSON.parse(mockStore.get('vaultlet.v1.pin.attempts') ?? '{}').failed;

/**
 * What an attacker does with the record copied off the phone (VLT-01): scrypt each
 * guess and try it against the sealed DEK — no access to the phone's hardware.
 */
async function openOffline(pin: string): Promise<Uint8Array | null> {
  const { salt, kdf, wrapped } = record();
  const kek = await deriveKey(pin, hexToBytes(salt), kdf);
  for (const aad of ['vaultlet.dek.v1', 'vaultlet.dek.v3:android-keystore']) {
    try {
      return open(kek, hexToBytes(wrapped), aad);
    } catch (error) {
      if (!(error instanceof DecryptionError)) throw error;
    }
  }
  return null;
}

beforeEach(() => {
  mockStore.clear();
  mockHw.available = true;
  mockHw.keys.clear();
  mockHw.failNextCreate = false;
  mockHw.nondeterministic = false;
  vault.lockVault();
});

describe('VLT-01: PIN key bound to the phone hardware', () => {
  it('reproduces the vulnerability on a scrypt-only (v2) record', async () => {
    mockHw.available = false;
    await vault.createVault(PIN);
    const dek = withSessionKey(bytesToHex);
    expect(record().v).toBe(2);
    // Right PIN guessed offline → the vault key, with nothing but the stored record.
    expect(bytesToHex((await openOffline(PIN))!)).toBe(dek);
  });

  it('a hardware-bound (v3) record cannot be opened offline, even with the right PIN', async () => {
    await vault.createVault(PIN);
    expect(record()).toMatchObject({ v: 3, hw: 'android-keystore' });
    expect(await openOffline(PIN)).toBeNull();
    // …while on the phone (with the hardware key) the PIN still works.
    vault.lockVault();
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
    expect(await vault.describePinProtection()).toEqual({
      version: 3,
      hardware: 'android-keystore',
      strongBox: true,
      secureHardware: true,
      upgradeIssue: null,
    });
  });

  it('wrong PINs still count on a v3 record', async () => {
    await vault.createVault(PIN);
    vault.lockVault();
    expect(await vault.unlockWithPin('000001')).toMatchObject({
      ok: false,
      reason: 'wrong-pin',
      failed: 1,
    });
  });

  it('an existing v2 vault moves to v3 on its next unlock, same key', async () => {
    mockHw.available = false;
    await vault.createVault(PIN);
    const dek = withSessionKey(bytesToHex);
    vault.lockVault();

    mockHw.available = true; // the update with the hardware module installed
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
    expect(record()).toMatchObject({ v: 3, hw: 'android-keystore' });
    expect(withSessionKey(bytesToHex)).toBe(dek);
    expect(await openOffline(PIN)).toBeNull();

    vault.lockVault();
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
    expect(withSessionKey(bytesToHex)).toBe(dek);
  });

  it('a failed migration leaves the v2 record working', async () => {
    mockHw.available = false;
    await vault.createVault(PIN);
    const before = mockStore.get(RECORD);
    vault.lockVault();

    mockHw.available = true;
    mockHw.nondeterministic = true; // hardware answers that don't repeat are never trusted
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
    expect(mockStore.get(RECORD)).toBe(before);
    expect((await vault.describePinProtection()).upgradeIssue).toMatch(/hardware key/i);
  });

  it('a missing hardware key is reported, never counted as a wrong PIN', async () => {
    await vault.createVault(PIN);
    vault.lockVault();
    mockHw.keys.clear();
    for (let i = 0; i < 12; i++) {
      expect(await vault.unlockWithPin(PIN)).toEqual({
        ok: false,
        reason: 'hardware-key-unavailable',
      });
    }
    expect(failedAttempts()).toBe(0);
  });

  it('a hardware-bound vault never downgrades: a failed PIN change keeps the old record', async () => {
    await vault.createVault(PIN);
    const before = mockStore.get(RECORD);
    mockHw.failNextCreate = true;
    await expect(vault.changePin(PIN, NEXT)).rejects.toThrow();
    expect(mockStore.get(RECORD)).toBe(before);
    vault.lockVault();
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
  });

  it('PIN change on a hardware-bound vault stays hardware-bound', async () => {
    await vault.createVault(PIN);
    expect(await vault.changePin(PIN, NEXT)).toEqual({ ok: true });
    expect(record()).toMatchObject({ v: 3, hw: 'android-keystore' });
    vault.lockVault();
    expect((await vault.unlockWithPin(PIN)).ok).toBe(false);
    expect(await vault.unlockWithPin(NEXT)).toEqual({ ok: true });
  });

  it('a new vault falls back to v2 only when the hardware key fails', async () => {
    mockHw.failNextCreate = true;
    await vault.createVault(PIN);
    expect(record().v).toBe(2);
    vault.lockVault();
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
  });

  it('wiping the vault deletes the hardware key', async () => {
    await vault.createVault(PIN);
    expect(mockHw.keys.size).toBe(1);
    await vault.destroyVaultKeys();
    expect(mockHw.keys.size).toBe(0);
  });
});
