/**
 * PIN attempt policy. Pure — persisted by the vault service.
 * 5 free attempts, then exponential back-off: 1, 2, 4, 8 … minutes, capped at 60.
 */
export interface AttemptState {
  failed: number;
  /** Epoch ms until which unlock is refused; 0 when not locked out. */
  lockedUntil: number;
}

export const FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 60_000;
const MAX_LOCKOUT_MS = 60 * 60_000;

export const initialAttemptState: AttemptState = { failed: 0, lockedUntil: 0 };

export function lockoutDurationMs(failed: number): number {
  if (failed < FREE_ATTEMPTS) return 0;
  return Math.min(BASE_LOCKOUT_MS * 2 ** (failed - FREE_ATTEMPTS), MAX_LOCKOUT_MS);
}

export function registerFailure(state: AttemptState, now: number): AttemptState {
  const failed = state.failed + 1;
  const duration = lockoutDurationMs(failed);
  return { failed, lockedUntil: duration > 0 ? now + duration : 0 };
}

export function remainingLockoutMs(state: AttemptState, now: number): number {
  return Math.max(state.lockedUntil - now, 0);
}

/** Attempts left before the next lockout kicks in (0 once back-off has started). */
export function attemptsBeforeLockout(state: AttemptState): number {
  return Math.max(FREE_ATTEMPTS - state.failed, 0);
}

export function parseAttemptState(raw: string | null): AttemptState {
  if (!raw) return initialAttemptState;
  try {
    const parsed = JSON.parse(raw) as Partial<AttemptState>;
    return {
      failed: Number.isFinite(parsed.failed) ? Number(parsed.failed) : 0,
      lockedUntil: Number.isFinite(parsed.lockedUntil) ? Number(parsed.lockedUntil) : 0,
    };
  } catch {
    return initialAttemptState;
  }
}
