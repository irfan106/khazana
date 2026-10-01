import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { EXTERNAL_ACTIVITY_GRACE_MS, isExternalActivityActive } from '@/services/externalActivity';
import { useSettingsStore } from '@/stores/settingsStore';

import { useVault } from './useVault';

/**
 * Locks the vault after the app has been in the background longer than the
 * configured timeout. "Immediately" locks as soon as the app is backgrounded.
 * Trips into a system UI we opened (scanner, picker, share sheet) get a longer grace.
 */
export function useAutoLock(): void {
  const { status, lock } = useVault();
  const autoLockSeconds = useSettingsStore((state) => state.autoLockSeconds);
  const backgroundedAt = useRef<number | null>(null);
  const graceMs = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (status !== 'unlocked' && status !== 'onboarding') return;

      if (next === 'background') {
        if (isExternalActivityActive()) {
          backgroundedAt.current = Date.now();
          graceMs.current = Math.max(EXTERNAL_ACTIVITY_GRACE_MS, autoLockSeconds * 1000);
        } else if (autoLockSeconds === 0) {
          lock();
          backgroundedAt.current = null;
        } else {
          backgroundedAt.current = Date.now();
          graceMs.current = autoLockSeconds * 1000;
        }
        return;
      }

      if (next === 'active' && backgroundedAt.current != null) {
        const elapsed = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (elapsed >= graceMs.current) lock();
      }
    });
    return () => subscription.remove();
  }, [status, autoLockSeconds, lock]);
}
