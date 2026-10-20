import { createMMKV } from 'react-native-mmkv';

/**
 * Non-sensitive UI preferences only (theme, haptics, onboarding flag…).
 * Anything secret belongs in SecureStore / the encrypted DB — never here.
 */
export const preferencesStorage = createMMKV({ id: 'vaultlet.preferences' });

/** zustand `persist` adapter. */
export const preferencesStateStorage = {
  getItem: (name: string) => preferencesStorage.getString(name) ?? null,
  setItem: (name: string, value: string) => preferencesStorage.set(name, value),
  removeItem: (name: string) => {
    preferencesStorage.remove(name);
  },
};
