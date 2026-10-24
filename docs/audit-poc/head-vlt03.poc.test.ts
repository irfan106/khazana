/**
 * @jest-environment node
 *
 * VLT-03 against the AUDITED commit, including what happens after "recovering" with biometrics.
 */
// @ts-nocheck — audit reproduction; targets cbdc898 and/or the working tree, run per docs/audit-poc/README.md
/* eslint-disable */
import { bytesToHex, requireSessionKey } from '@/services/crypto';

const mockStore = new Map<string, string>();
const mockFail: { key: string | null } = { key: null };
const mockHooks: { onDerive: ((n: number) => void) | null; calls: number } = { onDerive: null, calls: 0 };

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    if (mockFail.key === key) throw new Error('simulated process death');
    mockStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));
jest.mock('@/services/crypto/kdf', () => {
  const actual = jest.requireActual('@/services/crypto/kdf');
  return {
    ...actual,
    PIN_KDF_PARAMS: { algorithm: 'scrypt', N: 1024, r: 8, p: 1 },
    deriveKey: (...args: unknown[]) => {
      mockHooks.calls += 1;
      const p = actual.deriveKey(...args);
      mockHooks.onDerive?.(mockHooks.calls);
      return p;
    },
  };
});

// eslint-disable-next-line import/first
import * as vault from '@/services/auth/vault';

const OLD = '482915';
const NEXT = '700311';
const THIRD = '193857';
const isZero = (hex: string) => /^0+$/.test(hex);

beforeEach(() => {
  mockStore.clear();
  mockFail.key = null;
  mockHooks.onDerive = null;
  vault.lockVault();
});

it('race: lock during new-PIN KDF → new PIN unwraps to an all-zero DEK; old PIN dead', async () => {
  await vault.createVault(OLD);
  await vault.enableBiometricUnlock();
  const real = bytesToHex(requireSessionKey());
  mockHooks.calls = 0;
  mockHooks.onDerive = (n) => n === 2 && vault.lockVault();
  expect(await vault.changePin(OLD, NEXT)).toEqual({ ok: true }); // UI shows success
  mockHooks.onDerive = null;

  expect((await vault.unlockWithPin(OLD)).ok).toBe(false);
  expect(await vault.unlockWithPin(NEXT)).toEqual({ ok: true });
  expect(isZero(bytesToHex(requireSessionKey()))).toBe(true); // → DB open fails (DatabaseKeyError)

  // "Recover" with biometrics: the real DEK is back…
  vault.lockVault();
  expect((await vault.unlockWithBiometrics()).ok).toBe(true);
  expect(bytesToHex(requireSessionKey())).toBe(real);
  // …then the user changes the PIN again (needs the current = NEXT PIN). The session key
  // is silently swapped for zeros while the DB stays open with the real key, so any blob
  // written from here on is sealed with the zero key.
  expect(await vault.changePin(NEXT, THIRD)).toEqual({ ok: true });
  expect(isZero(bytesToHex(requireSessionKey()))).toBe(true);
});

it('crash between the 3 keychain writes → neither PIN unlocks', async () => {
  await vault.createVault(OLD);
  mockFail.key = 'vaultlet.v1.dek.pin';
  await expect(vault.changePin(OLD, NEXT)).rejects.toThrow('simulated process death');
  mockFail.key = null;
  vault.lockVault();
  expect((await vault.unlockWithPin(OLD)).ok).toBe(false);
  expect((await vault.unlockWithPin(NEXT)).ok).toBe(false);
});
