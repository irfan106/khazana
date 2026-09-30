import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { IS_DEV_VARIANT } from '@/constants/config';
import type { ThemePreference } from '@/design-system';
import { preferencesStateStorage } from '@/services/storage/preferences';

/** Auto-lock delay after the app leaves the foreground. 0 = immediately. */
export type AutoLockSeconds = 0 | 30 | 60 | 300 | 900;

interface SettingsState {
  themePreference: ThemePreference;
  hapticsEnabled: boolean;
  autoLockSeconds: AutoLockSeconds;
  clipboardClearSeconds: number;
  /** Ask for biometrics before revealing a full card number / CVV. */
  revealRequiresAuth: boolean;
  /**
   * App-wide screenshot / recording block. On Android this is FLAG_SECURE, which is also
   * the only reliable way to blank the recents-screen preview.
   */
  blockScreenshots: boolean;

  setThemePreference: (preference: ThemePreference) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAutoLockSeconds: (seconds: AutoLockSeconds) => void;
  setClipboardClearSeconds: (seconds: number) => void;
  setRevealRequiresAuth: (enabled: boolean) => void;
  setBlockScreenshots: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      themePreference: 'system',
      hapticsEnabled: true,
      autoLockSeconds: 30,
      clipboardClearSeconds: 45,
      revealRequiresAuth: true,
      // Off in dev builds so screens can be captured while developing.
      blockScreenshots: !IS_DEV_VARIANT,

      setThemePreference: (themePreference) => set({ themePreference }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setAutoLockSeconds: (autoLockSeconds) => set({ autoLockSeconds }),
      setClipboardClearSeconds: (clipboardClearSeconds) => set({ clipboardClearSeconds }),
      setRevealRequiresAuth: (revealRequiresAuth) => set({ revealRequiresAuth }),
      setBlockScreenshots: (blockScreenshots) => set({ blockScreenshots }),
    }),
    {
      name: 'settings',
      version: 2,
      storage: createJSONStorage(() => preferencesStateStorage),
      // v1 → v2 only added fields; defaults fill them in.
      migrate: (persisted) => persisted as SettingsState,
    },
  ),
);
