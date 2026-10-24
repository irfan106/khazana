import { requireOptionalNativeModule } from 'expo-modules-core';

interface MonotonicClockNativeModule {
  elapsedRealtimeMs(): number;
  bootId(): string | null;
}

// Optional: a build made before this module existed (or Jest) has no native side.
const MonotonicClock = requireOptionalNativeModule<MonotonicClockNativeModule>('MonotonicClock');

export interface MonotonicReading {
  /** Milliseconds since boot, sleep included. */
  uptime: number;
  /** Changes with every reboot; null when unknown. */
  boot: string | null;
}

/**
 * Reads the monotonic clock. Without the native module it falls back to the wall clock
 * (which the user can move), marked with a boot id of its own.
 */
export function readMonotonicClock(): MonotonicReading {
  if (!MonotonicClock) return { uptime: Date.now(), boot: 'wall-clock' };
  return { uptime: MonotonicClock.elapsedRealtimeMs(), boot: MonotonicClock.bootId() };
}
