import { create } from 'zustand';

import type { StepUpAction, StepUpGrant } from '@/services/auth';

/** A pending "enter your vault PIN" prompt. In memory only; one at a time. */
export interface StepUpRequest {
  action: StepUpAction;
  /** What the PIN is for, shown under the title ("Export a backup"). */
  reason: string;
  resolve: (grant: StepUpGrant | null) => void;
}

interface StepUpState {
  request: StepUpRequest | null;
  open: (request: StepUpRequest) => void;
  /** Ends the prompt with `grant` (null = cancelled). */
  finish: (grant: StepUpGrant | null) => void;
}

export const useStepUpStore = create<StepUpState>()((set, get) => ({
  request: null,
  open: (request) => {
    // A new prompt replaces (and cancels) any earlier one.
    get().request?.resolve(null);
    set({ request });
  },
  finish: (grant) => {
    const { request } = get();
    set({ request: null });
    request?.resolve(grant);
  },
}));
