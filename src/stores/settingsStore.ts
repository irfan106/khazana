import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { IS_DEV_VARIANT } from '@/constants/config';
import { DEFAULT_CARD_THEME, type ThemePreference } from '@/design-system';
import { preferencesStateStorage } from '@/services/storage/preferences';
import { isStorableSearch } from '@/utils/search';

/** Auto-lock delay after the app leaves the foreground. 0 = immediately. */
export type AutoLockSeconds = 0 | 30 | 60 | 300 | 900;

export const WIPE_AFTER_FAILURES = 10;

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
  /** Erase the vault after WIPE_AFTER_FAILURES wrong PINs in a row. */
  wipeAfterFailures: boolean;

  /** Theme new cards start with (a bank's suggested theme still wins). */
  defaultCardThemeId: string;
  /** Master switch for local reminder notifications. */
  remindersEnabled: boolean;
  billReminders: boolean;
  cardExpiryReminders: boolean;
  documentExpiryReminders: boolean;
  billLeadDays: number;
  /** ISO time of the last successful backup export (not sensitive). */
  lastBackupAt: string | null;
  /** Text-only recent queries (never digits — see utils/search). */
  recentSearches: string[];
  /** Person the app is showing (profile id), or null for everyone. */
  activeProfileId: string | null;

  setThemePreference: (preference: ThemePreference) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAutoLockSeconds: (seconds: AutoLockSeconds) => void;
  setClipboardClearSeconds: (seconds: number) => void;
  setRevealRequiresAuth: (enabled: boolean) => void;
  setBlockScreenshots: (enabled: boolean) => void;
  setWipeAfterFailures: (enabled: boolean) => void;
  setDefaultCardThemeId: (themeId: string) => void;
  setRemindersEnabled: (enabled: boolean) => void;
  setBillReminders: (enabled: boolean) => void;
  setCardExpiryReminders: (enabled: boolean) => void;
  setDocumentExpiryReminders: (enabled: boolean) => void;
  setBillLeadDays: (days: number) => void;
  setLastBackupAt: (iso: string | null) => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setActiveProfileId: (profileId: string | null) => void;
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
      wipeAfterFailures: false,
      defaultCardThemeId: DEFAULT_CARD_THEME,
      remindersEnabled: true,
      billReminders: true,
      cardExpiryReminders: true,
      documentExpiryReminders: true,
      billLeadDays: 3,
      lastBackupAt: null,
      recentSearches: [],
      activeProfileId: null,

      setThemePreference: (themePreference) => set({ themePreference }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setAutoLockSeconds: (autoLockSeconds) => set({ autoLockSeconds }),
      setClipboardClearSeconds: (clipboardClearSeconds) => set({ clipboardClearSeconds }),
      setRevealRequiresAuth: (revealRequiresAuth) => set({ revealRequiresAuth }),
      setBlockScreenshots: (blockScreenshots) => set({ blockScreenshots }),
      setWipeAfterFailures: (wipeAfterFailures) => set({ wipeAfterFailures }),
      setDefaultCardThemeId: (defaultCardThemeId) => set({ defaultCardThemeId }),
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setBillReminders: (billReminders) => set({ billReminders }),
      setCardExpiryReminders: (cardExpiryReminders) => set({ cardExpiryReminders }),
      setDocumentExpiryReminders: (documentExpiryReminders) => set({ documentExpiryReminders }),
      setBillLeadDays: (billLeadDays) => set({ billLeadDays }),
      setLastBackupAt: (lastBackupAt) => set({ lastBackupAt }),
      addRecentSearch: (query) =>
        set((state) => {
          const clean = query.trim();
          if (!isStorableSearch(clean)) return state;
          const rest = state.recentSearches.filter(
            (item) => item.toLowerCase() !== clean.toLowerCase(),
          );
          return { recentSearches: [clean, ...rest].slice(0, 6) };
        }),
      clearRecentSearches: () => set({ recentSearches: [] }),
      setActiveProfileId: (activeProfileId) => set({ activeProfileId }),
    }),
    {
      name: 'settings',
      version: 5,
      storage: createJSONStorage(() => preferencesStateStorage),
      // v1 → v5 only added fields; defaults fill them in.
      migrate: (persisted) => persisted as SettingsState,
    },
  ),
);
