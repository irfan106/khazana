import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import {
  addHeavyTestData,
  addStoreDemoData,
  addTestData,
  removeTestData,
  type SeedCounts,
  type SeedProgress,
} from '@/services/dev/testData';
import { useSettingsStore } from '@/stores/settingsStore';

/** Dev-only: fills the open vault with test cards/documents, or removes them. */
export function useTestData() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<SeedProgress | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => queryClient.invalidateQueries(), [queryClient]);

  const add = useCallback(
    async (counts: { cards: number; documents: number }): Promise<SeedCounts> => {
      setBusy(true);
      try {
        return await addTestData(counts, setProgress);
      } finally {
        setBusy(false);
        setProgress(null);
        await refresh();
      }
    },
    [refresh],
  );

  const addHeavy = useCallback(
    async (megabytes: number): Promise<SeedCounts> => {
      setBusy(true);
      try {
        return await addHeavyTestData(megabytes, setProgress);
      } finally {
        setBusy(false);
        setProgress(null);
        await refresh();
      }
    },
    [refresh],
  );

  const addDemo = useCallback(async (): Promise<SeedCounts> => {
    setBusy(true);
    try {
      const added = await addStoreDemoData(setProgress);
      // Screenshots shouldn't show the first-backup nudge.
      useSettingsStore.getState().setLastBackupAt(new Date().toISOString());
      return added;
    } finally {
      setBusy(false);
      setProgress(null);
      await refresh();
    }
  }, [refresh]);

  const remove = useCallback(async () => {
    setBusy(true);
    try {
      return removeTestData();
    } finally {
      setBusy(false);
      await refresh();
    }
  }, [refresh]);

  return { add, addHeavy, addDemo, remove, busy, progress };
}
