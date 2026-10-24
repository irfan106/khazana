import { useCallback } from 'react';

import { useSettingsStore, WIPE_AFTER_FAILURES } from '@/stores/settingsStore';
import { triesBeforeWipe } from '@/utils/pin';

import { useVault } from './useVault';

/**
 * The opt-in "erase after N wrong PINs" rule, for every place that checks the vault PIN
 * (lock screen, vault PIN prompt, change PIN). They share one failure counter, so a
 * guess made anywhere counts toward the wipe.
 */
export function useWipeAfterFailures() {
  const enabled = useSettingsStore((state) => state.wipeAfterFailures);
  const { wipe } = useVault();

  /** Wrong PINs left before the wipe, or null when the setting is off. */
  const triesLeft = useCallback(
    (failed: number) => triesBeforeWipe(failed, enabled, WIPE_AFTER_FAILURES),
    [enabled],
  );

  /** Erases the vault when `failed` has reached the limit. True when it did. */
  const wipeIfDue = useCallback(
    async (failed: number): Promise<boolean> => {
      if (triesLeft(failed) !== 0) return false;
      await wipe();
      return true;
    },
    [triesLeft, wipe],
  );

  return { triesLeft, wipeIfDue };
}
