/**
 * While the user is in a system UI we launched (scanner, photo picker, share sheet),
 * the app is backgrounded but not abandoned. Auto-lock skips that window, up to a cap,
 * so returning from a picker doesn't lock the vault and purge the import.
 */
export const EXTERNAL_ACTIVITY_GRACE_MS = 10 * 60 * 1000;

let startedAt: number | null = null;

export async function withExternalActivity<T>(task: () => Promise<T>): Promise<T> {
  startedAt = Date.now();
  try {
    return await task();
  } finally {
    startedAt = null;
  }
}

/** True while an external UI we launched is (recently) open. */
export function isExternalActivityActive(now = Date.now()): boolean {
  return startedAt != null && now - startedAt < EXTERNAL_ACTIVITY_GRACE_MS;
}
