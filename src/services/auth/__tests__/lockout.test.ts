import {
  attemptsBeforeLockout,
  initialAttemptState,
  lockoutDurationMs,
  parseAttemptState,
  registerFailure,
  remainingLockoutMs,
} from '@/services/auth/lockout';

const MINUTE = 60_000;

describe('lockout policy', () => {
  it('allows 5 free attempts', () => {
    for (let failed = 0; failed < 5; failed++) {
      expect(lockoutDurationMs(failed)).toBe(0);
    }
  });

  it('backs off exponentially and caps at 60 minutes', () => {
    expect(lockoutDurationMs(5)).toBe(1 * MINUTE);
    expect(lockoutDurationMs(6)).toBe(2 * MINUTE);
    expect(lockoutDurationMs(8)).toBe(8 * MINUTE);
    expect(lockoutDurationMs(20)).toBe(60 * MINUTE);
  });

  it('tracks failures and lockout deadline', () => {
    let state = initialAttemptState;
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) state = registerFailure(state, now);
    expect(state).toEqual({ failed: 4, lockedUntil: 0 });
    expect(attemptsBeforeLockout(state)).toBe(1);

    state = registerFailure(state, now);
    expect(state.failed).toBe(5);
    expect(remainingLockoutMs(state, now)).toBe(MINUTE);
    expect(remainingLockoutMs(state, now + MINUTE + 1)).toBe(0);
    expect(attemptsBeforeLockout(state)).toBe(0);
  });

  it('parses stored state defensively', () => {
    expect(parseAttemptState(null)).toEqual(initialAttemptState);
    expect(parseAttemptState('not json')).toEqual(initialAttemptState);
    expect(parseAttemptState('{"failed":3,"lockedUntil":42}')).toEqual({
      failed: 3,
      lockedUntil: 42,
    });
    expect(parseAttemptState('{"failed":"x"}')).toEqual(initialAttemptState);
  });
});
