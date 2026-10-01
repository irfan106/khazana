import { create } from 'zustand';

/**
 * In-memory only — never persisted. Mirrors the vault's lock state for the UI.
 * - booting:      reading keychain state (splash stays up)
 * - needs-setup:  no vault yet → onboarding
 * - onboarding:   vault created + unlocked, finishing setup (biometrics step)
 * - locked:       vault exists, key not in memory → lock screen
 * - unlocked:     app
 */
export type SessionStatus = 'booting' | 'needs-setup' | 'onboarding' | 'locked' | 'unlocked';

interface SessionState {
  status: SessionStatus;
  setStatus: (status: SessionStatus) => void;
}

export const useSessionStore = create<SessionState>()((set) => ({
  status: 'booting',
  setStatus: (status) => set({ status }),
}));
