import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { UnlockResult } from '@/services/auth';
import {
  changePin,
  disableBiometricUnlock,
  enableBiometricUnlock,
  getBiometricCapability,
  getLockoutRemainingMs,
  isBiometricUnlockEnabled,
} from '@/services/auth';
import {
  bootstrapVault,
  lockVaultSession,
  setupVault,
  unlockVaultWithBiometrics,
  unlockVaultWithPin,
  wipeVault,
} from '@/services/vaultSession';
import { useSessionStore } from '@/stores/sessionStore';

/** Vault lifecycle for screens: status + actions that keep the session store in sync. */
export function useVault() {
  const status = useSessionStore((state) => state.status);
  const setStatus = useSessionStore((state) => state.setStatus);
  const queryClient = useQueryClient();

  const bootstrap = useCallback(async () => {
    setStatus(await bootstrapVault());
  }, [setStatus]);

  /** Creates the vault; status stays in 'onboarding' until `finishOnboarding`. */
  const setup = useCallback(
    async (pin: string) => {
      await setupVault(pin);
      setStatus('onboarding');
    },
    [setStatus],
  );

  const finishOnboarding = useCallback(() => setStatus('unlocked'), [setStatus]);

  const handleUnlock = useCallback(
    (result: UnlockResult) => {
      if (result.ok) setStatus('unlocked');
      return result;
    },
    [setStatus],
  );

  const unlockWithPin = useCallback(
    async (pin: string) => handleUnlock(await unlockVaultWithPin(pin)),
    [handleUnlock],
  );

  const unlockWithBiometrics = useCallback(
    async (prompt?: string) => handleUnlock(await unlockVaultWithBiometrics(prompt)),
    [handleUnlock],
  );

  const lock = useCallback(() => {
    lockVaultSession();
    // Cached query results may contain vault data — drop them with the key.
    queryClient.clear();
    setStatus('locked');
  }, [queryClient, setStatus]);

  const wipe = useCallback(async () => {
    await wipeVault();
    queryClient.clear();
    setStatus('needs-setup');
  }, [queryClient, setStatus]);

  return {
    status,
    bootstrap,
    setup,
    finishOnboarding,
    unlockWithPin,
    unlockWithBiometrics,
    lock,
    wipe,
    changePin,
    enableBiometrics: enableBiometricUnlock,
    disableBiometrics: disableBiometricUnlock,
    isBiometricEnabled: isBiometricUnlockEnabled,
    getBiometricCapability,
    getLockoutRemainingMs,
  };
}
