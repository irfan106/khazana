import * as Clipboard from 'expo-clipboard';
import QuickCrypto from 'react-native-quick-crypto';

import {
  clearSensitiveString,
  clearsNatively,
  setSensitiveString,
} from '../../../modules/secure-clipboard';

/**
 * Copies a sensitive value and clears it after `clearAfterSeconds`, never wiping
 * something the user copied since (as far as the OS lets us tell).
 *
 * The native side does the clearing (modules/secure-clipboard): on Android a main-
 * looper timer that still fires with the app in the background — where a JS timer
 * can't read the clipboard to check it — and iOS's own clip expiry. The copy is also
 * marked sensitive (Android: hidden from the clipboard preview; iOS: local-only).
 *
 * Builds without the native clear fall back to a JS timer that compares a SHA-256
 * digest of the value (only works while the app is in front).
 */
let pending: { timer: ReturnType<typeof setTimeout>; digest: string } | null = null;

const digestOf = (value: string) => QuickCrypto.createHash('sha256').update(value).digest('hex');

async function clearIfStillOurs(digest: string): Promise<void> {
  try {
    const current = await Clipboard.getStringAsync();
    if (current && digestOf(current) === digest) {
      await Clipboard.setStringAsync('');
    }
  } catch {
    // Clipboard access can fail while backgrounded; the next copy/lock retries.
  }
}

export async function copySensitive(value: string, clearAfterSeconds: number): Promise<void> {
  await setSensitiveString(value, clearAfterSeconds);
  if (pending) clearTimeout(pending.timer);
  pending = null;
  if (clearsNatively) return;
  const digest = digestOf(value);
  pending = {
    digest,
    timer: setTimeout(() => {
      pending = null;
      void clearIfStillOurs(digest);
    }, clearAfterSeconds * 1000),
  };
}

/** Clears a pending sensitive copy immediately (e.g. on vault lock). */
export async function flushSensitiveClipboard(): Promise<void> {
  if (clearsNatively) {
    await clearSensitiveString().catch(() => false);
    return;
  }
  if (!pending) return;
  clearTimeout(pending.timer);
  const { digest } = pending;
  pending = null;
  await clearIfStillOurs(digest);
}
