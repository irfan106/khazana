import { useEffect } from 'react';

import { useAutoLock } from '@/hooks/useAutoLock';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useVault } from '@/hooks/useVault';

/** Headless: bootstraps the vault, enforces auto-lock and app-wide screen protection. */
export function SessionManager() {
  const { bootstrap } = useVault();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useAutoLock();
  useScreenProtection();
  return null;
}
