/**
 * @jest-environment node
 *
 * Audit PoCs — run from repo root with:
 *   npx jest --rootDir . --roots <this dir> (see command in report)
 * Uses in-memory mocks only; touches no device, no real keys, no repo files.
 */
// @ts-nocheck — audit reproduction; targets cbdc898 and/or the working tree, run per docs/audit-poc/README.md
/* eslint-disable */
import { bytesToHex, hexToBytes, open, requireSessionKey } from '@/services/crypto';
import { passphraseStrength } from '@/utils/passphrase';

const mockStore = new Map<string, string>();
let mockFailWriteOn: string | null = null;

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    if (mockFailWriteOn === key) throw new Error('simulated process death');
    mockStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
}));

const mockHooks: { onDerive: ((call: number) => void) | null; calls: number } = {
  onDerive: null,
  calls: 0,
};
jest.mock('@/services/crypto/kdf', () => {
  const actual = jest.requireActual('@/services/crypto/kdf');
  return {
    ...actual,
    PIN_KDF_PARAMS: { algorithm: 'scrypt', N: 1024, r: 8, p: 1 },
    deriveKey: (...args: unknown[]) => {
      mockHooks.calls += 1;
      const promise = actual.deriveKey(...args);
      mockHooks.onDerive?.(mockHooks.calls);
      return promise;
    },
  };
});

// eslint-disable-next-line import/first
import * as vault from '@/services/auth/vault';
// eslint-disable-next-line import/first
import { deriveKey } from '@/services/crypto/kdf';

const OLD = '482915';
const NEXT = '700311';

beforeEach(() => {
  mockStore.clear();
  mockFailWriteOn = null;
  vault.lockVault();
});

async function unwrapWith(pin: string): Promise<Uint8Array> {
  const salt = hexToBytes(mockStore.get('vaultlet.v1.pin.salt')!);
  const params = JSON.parse(mockStore.get('vaultlet.v1.pin.kdf')!);
  const kek = await deriveKey(pin, salt, params);
  return open(kek, hexToBytes(mockStore.get('vaultlet.v1.dek.pin')!), 'vaultlet.dek.v1');
}

describe('PoC: changePin vs lock race', () => {
  it('a lock during the KDF makes changePin seal an all-zero DEK under the new PIN', async () => {
    await vault.createVault(OLD);
    const realDek = bytesToHex(requireSessionKey());

    // Auto-lock fires while scrypt for the NEW PIN is running (e.g. app backgrounded
    // with auto-lock "Immediately"): changePin's 2nd KDF call.
    mockHooks.calls = 0;
    mockHooks.onDerive = (call) => {
      if (call === 2) vault.lockVault();
    };
    const result = await vault.changePin(OLD, NEXT).catch((e: unknown) => String(e));
    mockHooks.onDerive = null;

    const recovered = bytesToHex(await unwrapWith(NEXT));
    // eslint-disable-next-line no-console
    console.log('changePin result:', JSON.stringify(result), 'recovered DEK all zero:', /^0+$/.test(recovered));
    expect(recovered).not.toBe(realDek);
    expect(/^0+$/.test(recovered)).toBe(true);
  });
});

describe('PoC: non-atomic PIN re-wrap', () => {
  it('dying between the salt write and the wrapped-DEK write bricks both PINs', async () => {
    await vault.createVault(OLD);
    mockFailWriteOn = 'vaultlet.v1.dek.pin';
    await expect(vault.changePin(OLD, NEXT)).rejects.toThrow('simulated process death');
    mockFailWriteOn = null;
    vault.lockVault();
    const withOld = await vault.unlockWithPin(OLD);
    const withNew = await vault.unlockWithPin(NEXT);
    expect(withOld.ok).toBe(false);
    expect(withNew.ok).toBe(false);
  });
});

describe('PoC: lockout uses the wall clock', () => {
  it('moving the clock forward skips the back-off', async () => {
    await vault.createVault(OLD);
    vault.lockVault();
    let now = Date.now();
    for (let i = 0; i < 5; i++) await vault.unlockWithPin('000000', now);
    // 5th failure started a back-off; at the same wall-clock time the next try is refused.
    expect((await vault.unlockWithPin('000002', now)).reason).toBe('locked-out');
    // Attacker sets the phone's date forward instead of waiting: guesses are accepted
    // again, and each one only costs another clock change.
    for (let i = 0; i < 20; i++) {
      now += 61 * 60_000;
      expect((await vault.unlockWithPin(String(100000 + i), now)).reason).toBe('wrong-pin');
    }
  });
});

describe('PoC: weak backup passphrases pass the export gate', () => {
  it.each(['password', '12345678', 'aaaaaaaa', 'qwertyui'])('%s scores > 0', (value) => {
    expect(passphraseStrength(value, 8)).toBeGreaterThan(0);
  });
});
