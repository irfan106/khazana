import {
  attemptsBeforeLockout,
  type ClockReading,
  initialAttemptState,
  lockoutDurationMs,
  parseAttemptState,
  rebaseAttemptState,
  registerFailure,
  remainingLockoutMs,
} from '@/services/auth/lockout';

const MINUTE = 60_000;
const at = (uptime: number, boot: string | null = 'boot-1'): ClockReading => ({ uptime, boot });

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

  it('tracks failures and the pause', () => {
    let state = initialAttemptState;
    const now = at(1_000_000);
    for (let i = 0; i < 4; i++) state = registerFailure(state, now);
    expect(state).toEqual({ failed: 4, pause: null });
    expect(attemptsBeforeLockout(state)).toBe(1);

    state = registerFailure(state, now);
    expect(state.failed).toBe(5);
    expect(remainingLockoutMs(state, now)).toBe(MINUTE);
    expect(remainingLockoutMs(state, at(1_000_000 + MINUTE / 2))).toBe(MINUTE / 2);
    expect(remainingLockoutMs(state, at(1_000_000 + MINUTE + 1))).toBe(0);
    expect(attemptsBeforeLockout(state)).toBe(0);
  });

  it("ignores the phone's date: only time since boot counts", () => {
    let state = initialAttemptState;
    for (let i = 0; i < 5; i++) state = registerFailure(state, at(1_000_000));
    // Moving the date a day ahead doesn't touch the monotonic clock at all.
    const sameMoment = at(1_000_000 + 1_000);
    expect(remainingLockoutMs(state, sameMoment)).toBe(MINUTE - 1_000);
  });

  it('serves the whole pause again after a reboot', () => {
    let state = initialAttemptState;
    for (let i = 0; i < 6; i++) state = registerFailure(state, at(5_000_000));
    expect(remainingLockoutMs(state, at(5_000_000 + MINUTE))).toBe(MINUTE);

    const afterReboot = at(40_000, 'boot-2');
    expect(remainingLockoutMs(state, afterReboot)).toBe(2 * MINUTE);
    const rebased = rebaseAttemptState(state, afterReboot);
    expect(rebased.pause).toEqual({ startedAt: 40_000, boot: 'boot-2', ms: 2 * MINUTE });
    expect(remainingLockoutMs(rebased, at(40_000 + MINUTE, 'boot-2'))).toBe(MINUTE);
    expect(rebaseAttemptState(rebased, at(50_000, 'boot-2'))).toBe(rebased);
  });

  it('treats a clock that went backwards like a reboot', () => {
    let state = initialAttemptState;
    for (let i = 0; i < 5; i++) state = registerFailure(state, at(9_000_000, null));
    expect(remainingLockoutMs(state, at(1_000, null))).toBe(MINUTE);
  });

  it('parses stored state defensively', () => {
    expect(parseAttemptState(null)).toEqual(initialAttemptState);
    expect(parseAttemptState('not json')).toEqual(initialAttemptState);
    expect(
      parseAttemptState('{"failed":6,"pause":{"startedAt":42,"boot":"b","ms":120000}}'),
    ).toEqual({ failed: 6, pause: { startedAt: 42, boot: 'b', ms: 120_000 } });
    expect(parseAttemptState('{"failed":"x"}')).toEqual(initialAttemptState);
    expect(parseAttemptState('{"failed":3,"pause":{"startedAt":"x","ms":5}}')).toEqual({
      failed: 3,
      pause: null,
    });
  });

  it('reads the old wall-clock layout and serves its pause again', () => {
    const legacy = parseAttemptState('{"failed":5,"lockedUntil":1700000000000}');
    expect(legacy.failed).toBe(5);
    expect(remainingLockoutMs(legacy, at(10))).toBe(MINUTE);
    expect(parseAttemptState('{"failed":3,"lockedUntil":0}')).toEqual({ failed: 3, pause: null });
  });
});
