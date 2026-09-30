import { create } from 'zustand';

/** In-memory only — never persisted. Mirrors the vault's lock state for the UI. */
export type SessionStatus = 'booting' | 'needs-setup' | 'locked' | 'unlocked';

interface SessionState {
  status: SessionStatus;
  setStatus: (status: SessionStatus) => void;
}

export const useSessionStore = create<SessionState>()((set) => ({
  status: 'booting',
  setStatus: (status) => set({ status }),
}));
