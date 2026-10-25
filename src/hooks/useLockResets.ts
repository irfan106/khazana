import { useEffect } from 'react';

import { onVaultLock } from '@/services/auth';
import { useCardScanStore } from '@/stores/cardScanStore';
import { useScanRevealStore } from '@/stores/scanRevealStore';
import { useStepUpStore } from '@/stores/stepUpStore';

/**
 * In-memory UI state that must not outlive the unlocked session. Mount once at the root.
 *
 * - An open vault-PIN prompt is cancelled: otherwise it would reappear after the next
 *   unlock still wired to whatever started it (an erase or export someone else began).
 * - A pending card scan (with its full number) is dropped.
 * - Scan reveals are forgotten.
 */
export function useLockResets(): void {
  useEffect(
    () =>
      onVaultLock(() => {
        useStepUpStore.getState().finish(null);
        useCardScanStore.getState().take();
        useScanRevealStore.setState({ until: {} });
      }),
    [],
  );
}
