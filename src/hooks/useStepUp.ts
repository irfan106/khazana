import { useCallback, useEffect, useState } from 'react';

import {
  canStepUpWithoutPin,
  consumeGrant,
  PIN_LENGTH,
  type StepUpAction,
  type StepUpGrant,
  stepUpNeedsPin,
  stepUpWithDevice,
  stepUpWithoutPin,
  stepUpWithPin,
} from '@/services/auth';
import { useSettingsStore, WIPE_AFTER_FAILURES } from '@/stores/settingsStore';
import { type StepUpRequest, useStepUpStore } from '@/stores/stepUpStore';
import { triesBeforeWipe } from '@/utils/pin';

/**
 * Asks the user to prove it's them before a sensitive action (see services/auth/policy).
 * Resolves to a grant, or null when they cancel. Uses fingerprint / face / screen lock
 * where the policy allows it, and otherwise the vault PIN prompt (`StepUpHost`).
 */
export function useStepUp() {
  const open = useStepUpStore((state) => state.open);

  return useCallback(
    async (action: StepUpAction, reason: string): Promise<StepUpGrant | null> => {
      if (!(await stepUpNeedsPin(action))) return stepUpWithDevice(action, reason);
      return new Promise((resolve) => open({ action, reason, resolve }));
    },
    [open],
  );
}

/**
 * Gate for revealing a sensitive value. `always` (PINs, passwords) asks every time;
 * otherwise only while "Confirm before revealing" is on. True when it may be shown.
 */
export function useRevealGate() {
  const stepUp = useStepUp();
  const revealRequiresAuth = useSettingsStore((state) => state.revealRequiresAuth);

  return useCallback(
    async (reason: string, { always = false }: { always?: boolean } = {}): Promise<boolean> => {
      if (!always && !revealRequiresAuth) return true;
      return (await stepUp(always ? 'reveal.always' : 'reveal', reason)) != null;
    },
    [revealRequiresAuth, stepUp],
  );
}

/**
 * Gate for weakening a security setting (turning off a lock, a confirmation or a
 * screenshot block). Asks for the vault PIN; true when the change may go ahead.
 */
export function useSecuritySettingGate() {
  const stepUp = useStepUp();

  return useCallback(
    async (reason: string): Promise<boolean> => {
      const grant = await stepUp('settings.security', reason);
      if (!grant) return false;
      consumeGrant(grant, 'settings.security');
      return true;
    },
    [stepUp],
  );
}

/**
 * How a vault PIN prompt attempt ended. `failed` is the shared wrong-PIN count after a
 * wrong PIN (the host applies the erase-after-N rule with it).
 */
export type StepUpSubmitResult = { ok: true } | { ok: false; failed: number | null };

/** Drives the vault PIN prompt: the pending request, and submitting / cancelling it. */
export function useStepUpPrompt() {
  const request = useStepUpStore((state) => state.request);
  const finish = useStepUpStore((state) => state.finish);
  const wipeAfterFailures = useSettingsStore((state) => state.wipeAfterFailures);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // Which request the "use fingerprint instead" answer belongs to (RR-02).
  const [recovery, setRecovery] = useState<{ request: StepUpRequest; allowed: boolean } | null>(
    null,
  );
  const canRecover = request != null && recovery?.request === request && recovery.allowed;

  useEffect(() => {
    if (!request) return;
    let live = true;
    void canStepUpWithoutPin(request.action)
      .catch(() => false)
      .then((allowed) => {
        if (live) setRecovery({ request, allowed });
      });
    return () => {
      live = false;
    };
  }, [request]);

  const submit = useCallback(
    async (pin: string): Promise<StepUpSubmitResult> => {
      if (!request) return { ok: false, failed: null };
      setChecking(true);
      try {
        const result = await stepUpWithPin(request.action, pin);
        if (result.ok) {
          setError(null);
          finish(result.grant);
          return { ok: true };
        }
        const untilWipe =
          result.reason === 'wrong-pin'
            ? triesBeforeWipe(result.failed, wipeAfterFailures, WIPE_AFTER_FAILURES)
            : null;
        if (untilWipe != null && untilWipe <= 3) {
          setError(`Wrong PIN · ${untilWipe} more and Vaultlet erases everything`);
        } else if (
          result.reason === 'locked-out' ||
          (result.reason === 'wrong-pin' && result.lockedForMs > 0)
        ) {
          setError(
            `Too many wrong PINs. Try again in ${Math.ceil(result.lockedForMs / 60_000)} min.`,
          );
        } else if (result.reason === 'wrong-pin') {
          const left = result.attemptsLeft;
          setError(`Wrong PIN. ${left} attempt${left === 1 ? '' : 's'} left before a pause.`);
        } else if (result.reason === 'hardware-key-unavailable') {
          setError("This phone can't check your PIN any more.");
        } else {
          setError("Couldn't check the PIN. Try again.");
        }
        return { ok: false, failed: result.reason === 'wrong-pin' ? result.failed : null };
      } finally {
        setChecking(false);
      }
    },
    [finish, request, wipeAfterFailures],
  );

  const cancel = useCallback(() => {
    setError(null);
    finish(null);
  }, [finish]);

  /** Confirms with fingerprint / screen lock instead, where allowed. False if cancelled. */
  const recover = useCallback(async (): Promise<boolean> => {
    if (!request || !canRecover) return false;
    const grant = await stepUpWithoutPin(request.action, request.reason).catch(() => null);
    if (!grant) return false;
    setError(null);
    finish(grant);
    return true;
  }, [canRecover, finish, request]);

  return {
    request,
    error,
    checking,
    submit,
    cancel,
    canRecover,
    recover,
    pinLength: PIN_LENGTH,
  };
}
