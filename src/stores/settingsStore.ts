import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ThemePreference } from '@/design-system';
import { preferencesStateStorage } from '@/services/storage/preferences';

interface SettingsState {
  themePreference: ThemePreference;
  hapticsEnabled: boolean;
  setThemePreference: (preference: ThemePreference) => void;
  setHapticsEnabled: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      themePreference: 'system',
      hapticsEnabled: true,
      setThemePreference: (themePreference) => set({ themePreference }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => preferencesStateStorage),
    },
  ),
);
