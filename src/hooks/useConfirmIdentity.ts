import { useCallback } from 'react';

import { confirmWithBiometrics, getBiometricCapability } from '@/services/auth';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Gate for showing sensitive values (Aadhaar number…). Asks for biometrics when the
 * "reveal requires auth" setting is on and biometrics are available; otherwise passes.
 */
export function useConfirmIdentity() {
  const revealRequiresAuth = useSettingsStore((state) => state.revealRequiresAuth);

  return useCallback(
    async (reason: string): Promise<boolean> => {
      if (!revealRequiresAuth) return true;
      const capability = await getBiometricCapability();
      return !capability.available || confirmWithBiometrics(reason);
    },
    [revealRequiresAuth],
  );
}
