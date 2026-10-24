import { create } from 'zustand';

/**
 * Which documents' scans the user has just revealed (detail screen → full-screen
 * viewer). In memory only, and each reveal expires, like the 20-second number reveal.
 */
interface ScanRevealState {
  /** Document id → epoch ms until which its scans may show. */
  until: Record<string, number>;
  reveal: (documentId: string, forMs: number) => void;
  hide: (documentId: string) => void;
}

export const useScanRevealStore = create<ScanRevealState>()((set) => ({
  until: {},
  reveal: (documentId, forMs) =>
    set((state) => ({ until: { ...state.until, [documentId]: Date.now() + forMs } })),
  hide: (documentId) =>
    set((state) => {
      const { [documentId]: _hidden, ...rest } = state.until;
      return { until: rest };
    }),
}));

/** True while a reveal of `documentId`'s scans is still live. */
export function isScanRevealed(documentId: string, now = Date.now()): boolean {
  return (useScanRevealStore.getState().until[documentId] ?? 0) > now;
}
