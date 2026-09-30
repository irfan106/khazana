import { hasSessionKey, requireSessionKey, bytesToHex } from '@/services/crypto';

// In-memory Keychain. Items written with requireAuthentication are tracked separately
// so tests can simulate biometric success, cancellation and invalidation.
const mockStore = new Map<string, string>();
const mockBiometric: { mode: 'ok' | 'cancel' | 'invalidated' } = { mode: 'ok' };

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: jest.fn(async (key: string, options?: { requireAuthentication?: boolean }) => {
    if (options?.requireAuthentication) {
      if (mockBiometric.mode === 'cancel') throw new Error('User canceled the operation');
      if (mockBiometric.mode === 'invalidated') {
        throw new Error('Key permanently invalidated');
      }
    }
    return mockStore.get(key) ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
}));

// Keep tests fast: cheap scrypt params (production uses N = 2^15).
jest.mock('@/services/crypto/kdf', () => {
  const actual = jest.requireActual('@/services/crypto/kdf');
  return { ...actual, PIN_KDF_PARAMS: { algorithm: 'scrypt', N: 1024, r: 8, p: 1 } };
});

// eslint-disable-next-line import/first
import * as vault from '@/services/auth/vault';

const PIN = '482915';

beforeEach(() => {
  mockStore.clear();
  mockBiometric.mode = 'ok';
  vault.lockVault();
});

describe('vault', () => {
  it('creates a vault and unlocks the session', async () => {
    expect(await vault.isVaultInitialized()).toBe(false);
    await vault.createVault(PIN);
    expect(await vault.isVaultInitialized()).toBe(true);
    expect(vault.isUnlocked()).toBe(true);
  });

  it('never stores the PIN or the raw DEK outside biometric storage', async () => {
    await vault.createVault(PIN);
    const dekHex = bytesToHex(requireSessionKey());
    const everything = [...mockStore.values()].join('|');
    expect(everything).not.toContain(PIN);
    expect(everything).not.toContain(dekHex);
  });

  it('refuses invalid PINs and double creation', async () => {
    await expect(vault.createVault('12345')).rejects.toThrow('PIN must be exactly 6 digits.');
    await expect(vault.createVault('abcdef')).rejects.toThrow();
    await vault.createVault(PIN);
    await expect(vault.createVault(PIN)).rejects.toThrow('Vault already exists.');
  });

  it('unlocks with the right PIN and recovers the same key', async () => {
    await vault.createVault(PIN);
    const original = bytesToHex(requireSessionKey());
    vault.lockVault();
    expect(hasSessionKey()).toBe(false);

    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
    expect(bytesToHex(requireSessionKey())).toBe(original);
  });

  it('rejects a wrong PIN and locks out after 5 failures', async () => {
    await vault.createVault(PIN);
    vault.lockVault();
    const now = 5_000_000;

    for (let attempt = 1; attempt <= 4; attempt++) {
      const result = await vault.unlockWithPin('000000', now);
      expect(result).toMatchObject({ ok: false, reason: 'wrong-pin', attemptsLeft: 5 - attempt });
    }
    const fifth = await vault.unlockWithPin('000000', now);
    expect(fifth).toMatchObject({ ok: false, reason: 'wrong-pin', lockedForMs: 60_000 });

    // Even the correct PIN is refused during lockout.
    expect(await vault.unlockWithPin(PIN, now + 1_000)).toMatchObject({ reason: 'locked-out' });
    expect(hasSessionKey()).toBe(false);

    // After the lockout expires, the right PIN works and resets the counter.
    expect(await vault.unlockWithPin(PIN, now + 61_000)).toEqual({ ok: true });
    expect(await vault.getLockoutRemainingMs(now + 61_000)).toBe(0);
  });

  it('reports not-initialized before setup', async () => {
    expect(await vault.unlockWithPin(PIN)).toEqual({ ok: false, reason: 'not-initialized' });
  });

  it('changes the PIN without changing the key', async () => {
    await vault.createVault(PIN);
    const original = bytesToHex(requireSessionKey());

    expect(await vault.changePin('111111', '654321')).toMatchObject({ reason: 'wrong-pin' });
    expect(await vault.changePin(PIN, '654321')).toEqual({ ok: true });
    vault.lockVault();

    expect(await vault.unlockWithPin(PIN)).toMatchObject({ reason: 'wrong-pin' });
    expect(await vault.unlockWithPin('654321')).toEqual({ ok: true });
    expect(bytesToHex(requireSessionKey())).toBe(original);
  });

  describe('biometrics', () => {
    it('unlocks with the same key once enabled', async () => {
      await vault.createVault(PIN);
      const original = bytesToHex(requireSessionKey());
      expect(await vault.enableBiometricUnlock()).toBe(true);
      expect(await vault.isBiometricUnlockEnabled()).toBe(true);
      vault.lockVault();

      expect(await vault.unlockWithBiometrics()).toEqual({ ok: true });
      expect(bytesToHex(requireSessionKey())).toBe(original);
    });

    it('is unavailable until enabled', async () => {
      await vault.createVault(PIN);
      vault.lockVault();
      expect(await vault.unlockWithBiometrics()).toMatchObject({ reason: 'biometric-unavailable' });
    });

    it('keeps biometrics enabled when the user cancels', async () => {
      await vault.createVault(PIN);
      await vault.enableBiometricUnlock();
      vault.lockVault();
      mockBiometric.mode = 'cancel';

      expect(await vault.unlockWithBiometrics()).toMatchObject({ reason: 'biometric-cancelled' });
      expect(await vault.isBiometricUnlockEnabled()).toBe(true);
      expect(hasSessionKey()).toBe(false);
    });

    it('disables biometrics when the OS invalidates the key', async () => {
      await vault.createVault(PIN);
      await vault.enableBiometricUnlock();
      vault.lockVault();
      mockBiometric.mode = 'invalidated';

      expect(await vault.unlockWithBiometrics()).toMatchObject({ reason: 'biometric-invalidated' });
      expect(await vault.isBiometricUnlockEnabled()).toBe(false);
      // PIN still works.
      expect(await vault.unlockWithPin(PIN)).toEqual({ ok: true });
    });
  });

  it('runs lock listeners and survives a throwing listener', async () => {
    await vault.createVault(PIN);
    const calls: string[] = [];
    const offA = vault.onVaultLock(() => {
      throw new Error('boom');
    });
    const offB = vault.onVaultLock(() => calls.push('closed-db'));

    vault.lockVault();
    expect(calls).toEqual(['closed-db']);
    expect(hasSessionKey()).toBe(false);
    offA();
    offB();
  });

  it('destroys all keys', async () => {
    await vault.createVault(PIN);
    await vault.enableBiometricUnlock();
    await vault.destroyVaultKeys();
    expect(mockStore.size).toBe(0);
    expect(await vault.isVaultInitialized()).toBe(false);
  });
});
