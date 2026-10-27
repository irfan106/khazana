import * as LocalAuthentication from 'expo-local-authentication';

import { randomId } from '../crypto';
import type { ClockReading } from './lockout';
import {
  isBiometricUnlockEnabled,
  isPinHardwareKeyMissing,
  onVaultLock,
  readVaultClock,
  type UnlockFailure,
  verifyVaultPin,
} from './vault';

/**
 * Step-up authentication: one place that decides what proof each sensitive action
 * needs, and hands out a short-lived, single-use grant once it has been given.
 * Services that do the action check the grant themselves (`consumeGrant`), so the UI
 * can't skip the prompt by mistake.
 *
 *   reveal         Card / account / document numbers, when "Confirm before revealing"
 *                  is on. Fingerprint, face or the phone's screen lock.
 *   reveal.always  PINs and passwords, whatever the setting. Same proof.
 *   export.backup, restore.replace, vault.erase, settings.security
 *                  Copying out, replacing or erasing the whole vault, or weakening its
 *                  protection. The vault PIN itself: it proves knowledge of the vault
 *                  key, which the phone's screen lock (often known to others) doesn't.
 *
 * Whenever the phone has no screen lock at all, every action falls back to the vault
 * PIN — it never passes without a prompt.
 */
export type StepUpAction =
  | 'reveal'
  | 'reveal.always'
  | 'export.backup'
  | 'restore.replace'
  | 'vault.erase'
  | 'settings.security';

const PIN_ONLY: ReadonlySet<StepUpAction> = new Set([
  'export.backup',
  'restore.replace',
  'vault.erase',
  'settings.security',
]);

/** A grant has to be used straight away. */
const GRANT_TTL_MS = 2 * 60_000;

export interface StepUpGrant {
  readonly action: StepUpAction;
  readonly token: string;
}

export class StepUpRequiredError extends Error {
  constructor(readonly action: StepUpAction) {
    super(`Confirm it's you first (${action}).`);
    this.name = 'StepUpRequiredError';
  }
}

const grants = new Map<string, { action: StepUpAction; expiresAt: number }>();

// A grant belongs to the session that earned it: locking drops every unused one.
onVaultLock(() => grants.clear());

function issue(action: StepUpAction): StepUpGrant {
  const now = Date.now();
  for (const [token, grant] of grants) if (grant.expiresAt <= now) grants.delete(token);
  const token = randomId();
  grants.set(token, { action, expiresAt: now + GRANT_TTL_MS });
  return { action, token };
}

/** Uses up `grant` for `action`. Throws StepUpRequiredError if it isn't a live grant for it. */
export function consumeGrant(grant: StepUpGrant | null | undefined, action: StepUpAction): void {
  const entry = grant ? grants.get(grant.token) : undefined;
  if (grant) grants.delete(grant.token);
  if (!entry || entry.action !== action || entry.expiresAt <= Date.now()) {
    throw new StepUpRequiredError(action);
  }
}

/** True when `action` can only be confirmed with the vault PIN (on this phone, now). */
export async function stepUpNeedsPin(action: StepUpAction): Promise<boolean> {
  if (PIN_ONLY.has(action)) return true;
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level === LocalAuthentication.SecurityLevel.NONE;
}

/**
 * Confirms with fingerprint / face / the phone's screen lock. Null when cancelled or
 * failed. Throws if `action` needs the vault PIN instead (check `stepUpNeedsPin`).
 */
export async function stepUpWithDevice(
  action: StepUpAction,
  prompt: string,
): Promise<StepUpGrant | null> {
  if (await stepUpNeedsPin(action)) throw new StepUpRequiredError(action);
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    disableDeviceFallback: false,
    cancelLabel: 'Cancel',
  });
  return result.success ? issue(action) : null;
}

/**
 * When the vault PIN can't be used (forgotten, or its hardware key gone — RR-02), some
 * PIN-only actions accept the phone's own check instead:
 *   vault.erase    Always. No weaker than "Forgot PIN → erase" on the lock screen.
 *   export.backup  Only when the PIN's hardware key is gone (no PIN can work), and only
 *                  with a strong biometric, for a vault that already unlocks with it.
 * Everything else still needs the PIN, so a fingerprint alone can't set a new one.
 */
export async function canStepUpWithoutPin(action: StepUpAction): Promise<boolean> {
  if (action === 'vault.erase') return true;
  if (action === 'export.backup') {
    return (await isBiometricUnlockEnabled()) && (await isPinHardwareKeyMissing());
  }
  return false;
}

/** Confirms `action` without the vault PIN (see `canStepUpWithoutPin`). Null when cancelled. */
export async function stepUpWithoutPin(
  action: StepUpAction,
  prompt: string,
): Promise<StepUpGrant | null> {
  if (!(await canStepUpWithoutPin(action))) throw new StepUpRequiredError(action);
  const biometricOnly = action === 'export.backup';
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    cancelLabel: 'Cancel',
    disableDeviceFallback: biometricOnly,
    ...(biometricOnly ? { biometricsSecurityLevel: 'strong' as const } : {}),
  });
  return result.success ? issue(action) : null;
}

export type PinStepUpResult = { ok: true; grant: StepUpGrant } | UnlockFailure;

/** Confirms with the vault PIN (same back-off as the lock screen). */
export async function stepUpWithPin(
  action: StepUpAction,
  pin: string,
  clock: ClockReading = readVaultClock(),
): Promise<PinStepUpResult> {
  const result = await verifyVaultPin(pin, clock);
  return result.ok ? { ok: true, grant: issue(action) } : result;
}
