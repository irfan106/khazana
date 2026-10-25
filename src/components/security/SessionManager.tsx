import { useEffect } from 'react';

import { useAutoLock } from '@/hooks/useAutoLock';
import { useLockResets } from '@/hooks/useLockResets';
import { useNotificationRouting } from '@/hooks/useReminders';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useVault } from '@/hooks/useVault';

/**
 * Headless: bootstraps the vault, enforces auto-lock and app-wide screen protection,
 * routes tapped reminder notifications (after unlock), and drops session-only UI state
 * (open PIN prompt, pending card scan) on every lock.
 */
export function SessionManager() {
  const { bootstrap } = useVault();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useAutoLock();
  useLockResets();
  useScreenProtection();
  useNotificationRouting();
  return null;
}
