/**
 * PIN attempt policy. Pure — persisted by the vault service.
 * 5 free attempts, then exponential back-off: 1, 2, 4, 8 … minutes, capped at 60.
 *
 * Pauses are timed on a monotonic clock (time since boot, sleep included), never the
 * wall clock, so moving the phone's date forward doesn't end them early and moving it
 * back doesn't stretch them. A reboot resets that clock, so a pause interrupted by one
 * starts over in full.
 */

/** A reading of the monotonic clock (see services/auth/clock). */
export interface ClockReading {
  /** Milliseconds since boot. Only moves forward until the next reboot. */
  uptime: number;
  /** Changes with every reboot; null when the platform can't tell. */
  boot: string | null;
}

export interface AttemptPause {
  /** `uptime` when the pause began, on boot `boot`. */
  startedAt: number;
  boot: string | null;
  ms: number;
}

export interface AttemptState {
  failed: number;
  pause: AttemptPause | null;
}

export const FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 60_000;
const MAX_LOCKOUT_MS = 60 * 60_000;

export const initialAttemptState: AttemptState = { failed: 0, pause: null };

export function lockoutDurationMs(failed: number): number {
  if (failed < FREE_ATTEMPTS) return 0;
  return Math.min(BASE_LOCKOUT_MS * 2 ** (failed - FREE_ATTEMPTS), MAX_LOCKOUT_MS);
}

export function registerFailure(state: AttemptState, clock: ClockReading): AttemptState {
  const failed = state.failed + 1;
  const ms = lockoutDurationMs(failed);
  return { failed, pause: ms > 0 ? { startedAt: clock.uptime, boot: clock.boot, ms } : null };
}

/** Was `pause` started on this boot, with the clock still moving forward since? */
const sameBoot = (pause: AttemptPause, clock: ClockReading) =>
  pause.boot === clock.boot && clock.uptime >= pause.startedAt;

export function remainingLockoutMs(state: AttemptState, clock: ClockReading): number {
  const { pause } = state;
  if (!pause) return 0;
  // After a reboot (or a clock that went backwards) the pause hasn't been served.
  if (!sameBoot(pause, clock)) return pause.ms;
  return Math.max(pause.ms - (clock.uptime - pause.startedAt), 0);
}

/**
 * Re-anchors a pause from an earlier boot to this one, so it counts down again (from
 * the start). Returns the same object when nothing changed.
 */
export function rebaseAttemptState(state: AttemptState, clock: ClockReading): AttemptState {
  const { pause } = state;
  if (!pause || sameBoot(pause, clock)) return state;
  return { ...state, pause: { startedAt: clock.uptime, boot: clock.boot, ms: pause.ms } };
}

/** Attempts left before the next lockout kicks in (0 once back-off has started). */
export function attemptsBeforeLockout(state: AttemptState): number {
  return Math.max(FREE_ATTEMPTS - state.failed, 0);
}

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function parseAttemptState(raw: string | null): AttemptState {
  if (!raw) return initialAttemptState;
  try {
    const parsed = JSON.parse(raw) as {
      failed?: unknown;
      pause?: Partial<AttemptPause> | null;
      lockedUntil?: unknown;
    };
    const failed = finite(parsed.failed) && parsed.failed >= 0 ? parsed.failed : 0;
    const pause = parsed.pause;
    if (pause && finite(pause.startedAt) && finite(pause.ms) && pause.ms > 0) {
      const boot = typeof pause.boot === 'string' ? pause.boot : null;
      return { failed, pause: { startedAt: pause.startedAt, boot, ms: pause.ms } };
    }
    // v1 kept a wall-clock deadline: serve the pause again, on the monotonic clock.
    if (finite(parsed.lockedUntil) && parsed.lockedUntil > 0) {
      const ms = lockoutDurationMs(failed);
      return { failed, pause: ms > 0 ? { startedAt: 0, boot: 'legacy', ms } : null };
    }
    return { failed, pause: null };
  } catch {
    return initialAttemptState;
  }
}
