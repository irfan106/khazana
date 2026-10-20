import * as Clipboard from 'expo-clipboard';
import QuickCrypto from 'react-native-quick-crypto';

import { setSensitiveString } from '../../../modules/secure-clipboard';

/**
 * Copies a sensitive value and clears it after `clearAfterSeconds` —
 * but only if the clipboard still holds our value (never wipe something the user copied since).
 * Only a SHA-256 digest of the value is retained for that comparison.
 * The copy itself is marked sensitive (Android: hidden from the clipboard preview;
 * iOS: local-only, so it never syncs to a Mac/iPad, and it expires on its own).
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
  if (!pending) return;
  clearTimeout(pending.timer);
  const { digest } = pending;
  pending = null;
  await clearIfStillOurs(digest);
}
