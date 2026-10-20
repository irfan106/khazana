import { create } from 'zustand';

import type { ParsedCard } from '@/utils/parseCard';

/**
 * Hands a scan result from the camera screen to the add-card form in memory —
 * never through route params, which can end up in navigation state / logs.
 * `take` clears it so the number doesn't linger.
 */
interface CardScanState {
  pending: ParsedCard | null;
  setPending: (result: ParsedCard) => void;
  take: () => ParsedCard | null;
}

export const useCardScanStore = create<CardScanState>()((set, get) => ({
  pending: null,
  setPending: (pending) => set({ pending }),
  take: () => {
    const result = get().pending;
    if (result) set({ pending: null });
    return result;
  },
}));
