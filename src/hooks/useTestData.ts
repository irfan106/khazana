import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import {
  addTestData,
  removeTestData,
  type SeedCounts,
  type SeedProgress,
} from '@/services/dev/testData';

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

  const remove = useCallback(async () => {
    setBusy(true);
    try {
      return removeTestData();
    } finally {
      setBusy(false);
      await refresh();
    }
  }, [refresh]);

  return { add, remove, busy, progress };
}
