import { useEffect } from 'react';

import { useAutoLock } from '@/hooks/useAutoLock';
import { useNotificationRouting } from '@/hooks/useReminders';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useVault } from '@/hooks/useVault';

/**
 * Headless: bootstraps the vault, enforces auto-lock and app-wide screen protection,
 * and routes tapped reminder notifications (after unlock).
 */
export function SessionManager() {
  const { bootstrap } = useVault();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useAutoLock();
  useScreenProtection();
  useNotificationRouting();
  return null;
}
