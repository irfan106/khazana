const mockStore = new Map<string, string>();
const mockDevice: { level: number; success: boolean; prompts: number } = {
  level: 2,
  success: true,
  prompts: 0,
};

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

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => mockDevice.level),
  authenticateAsync: jest.fn(async () => {
    mockDevice.prompts += 1;
    return { success: mockDevice.success };
  }),
}));

jest.mock('@/services/crypto/kdf', () => {
  const actual = jest.requireActual('@/services/crypto/kdf');
  return { ...actual, PIN_KDF_PARAMS: { algorithm: 'scrypt', N: 1024, r: 8, p: 1 } };
});

// eslint-disable-next-line import/first
import {
  consumeGrant,
  stepUpNeedsPin,
  StepUpRequiredError,
  stepUpWithDevice,
  stepUpWithPin,
} from '@/services/auth/policy';
// eslint-disable-next-line import/first
import * as vault from '@/services/auth/vault';
// eslint-disable-next-line import/first
import { hasSessionKey } from '@/services/crypto';

const PIN = '482915';
const at = (uptime: number) => ({ uptime, boot: 'boot-1' });

beforeEach(async () => {
  mockStore.clear();
  Object.assign(mockDevice, { level: 2, success: true, prompts: 0 });
  vault.lockVault();
  await vault.createVault(PIN);
});

describe('step-up policy', () => {
  it('a grant earned before a lock is refused after it (RR-01)', async () => {
    const result = await stepUpWithPin('vault.erase', PIN, at(1_000));
    if (!result.ok) throw new Error('PIN step-up failed');
    vault.lockVault();
    expect(() => consumeGrant(result.grant, 'vault.erase')).toThrow(StepUpRequiredError);
  });

  it('needs the vault PIN for whole-vault and security actions', async () => {
    for (const action of [
      'export.backup',
      'restore.replace',
      'vault.erase',
      'settings.security',
    ] as const) {
      expect(await stepUpNeedsPin(action)).toBe(true);
      await expect(stepUpWithDevice(action, 'x')).rejects.toThrow(StepUpRequiredError);
    }
    expect(mockDevice.prompts).toBe(0);
  });

  it('lets reveals use the phone lock, and falls back to the PIN without one', async () => {
    expect(await stepUpNeedsPin('reveal')).toBe(false);
    const grant = await stepUpWithDevice('reveal', 'Show card number');
    expect(grant?.action).toBe('reveal');

    mockDevice.level = 0; // no screen lock, no biometrics
    expect(await stepUpNeedsPin('reveal')).toBe(true);
    expect(await stepUpNeedsPin('reveal.always')).toBe(true);
    await expect(stepUpWithDevice('reveal', 'x')).rejects.toThrow(StepUpRequiredError);
  });

  it('returns no grant when the device prompt is cancelled', async () => {
    mockDevice.success = false;
    expect(await stepUpWithDevice('reveal.always', 'Show PIN')).toBeNull();
  });

  it('grants on the right PIN, without touching the session', async () => {
    vault.lockVault();
    const result = await stepUpWithPin('export.backup', PIN);
    expect(result.ok).toBe(true);
    expect(hasSessionKey()).toBe(false);
  });

  it('refuses a wrong PIN and counts it toward the back-off', async () => {
    const now = 9_000_000;
    for (let i = 0; i < 4; i++) {
      expect(await stepUpWithPin('vault.erase', '000000', at(now))).toMatchObject({
        ok: false,
        reason: 'wrong-pin',
      });
    }
    expect(await stepUpWithPin('vault.erase', '000000', at(now))).toMatchObject({
      reason: 'wrong-pin',
      lockedForMs: 60_000,
    });
    // The lock screen is paused too.
    expect(await vault.unlockWithPin(PIN, at(now + 1_000))).toMatchObject({ reason: 'locked-out' });
  });

  it('accepts a grant once, for its own action only', async () => {
    const result = await stepUpWithPin('export.backup', PIN);
    if (!result.ok) throw new Error('expected a grant');
    expect(() => consumeGrant(result.grant, 'vault.erase')).toThrow(StepUpRequiredError);

    const again = await stepUpWithPin('export.backup', PIN);
    if (!again.ok) throw new Error('expected a grant');
    consumeGrant(again.grant, 'export.backup');
    expect(() => consumeGrant(again.grant, 'export.backup')).toThrow(StepUpRequiredError);
  });

  it('rejects missing, forged and expired grants', async () => {
    expect(() => consumeGrant(null, 'export.backup')).toThrow(StepUpRequiredError);
    expect(() =>
      consumeGrant({ action: 'export.backup', token: 'made-up' }, 'export.backup'),
    ).toThrow(StepUpRequiredError);

    const result = await stepUpWithPin('export.backup', PIN);
    if (!result.ok) throw new Error('expected a grant');
    const spy = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3 * 60_000);
    try {
      expect(() => consumeGrant(result.grant, 'export.backup')).toThrow(StepUpRequiredError);
    } finally {
      spy.mockRestore();
    }
  });
});
