import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useSettingsStore } from '@/stores/settingsStore';

import { useVault } from './useVault';

/**
 * Locks the vault after the app has been in the background longer than the
 * configured timeout. "Immediately" locks as soon as the app is backgrounded.
 */
export function useAutoLock(): void {
  const { status, lock } = useVault();
  const autoLockSeconds = useSettingsStore((state) => state.autoLockSeconds);
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (status !== 'unlocked' && status !== 'onboarding') return;

      if (next === 'background') {
        if (autoLockSeconds === 0) {
          lock();
          backgroundedAt.current = null;
        } else {
          backgroundedAt.current = Date.now();
        }
        return;
      }

      if (next === 'active' && backgroundedAt.current != null) {
        const elapsed = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (elapsed >= autoLockSeconds * 1000) lock();
      }
    });
    return () => subscription.remove();
  }, [status, autoLockSeconds, lock]);
}
