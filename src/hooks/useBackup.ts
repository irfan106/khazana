import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  type BackupBundle,
  type BackupDestination,
  BackupError,
  type BackupErrorReason,
  type BundleCounts,
  countBundle,
  exportBackup,
  type ExportResult,
  type ImportMode,
  openBackup,
  pickBackupFile,
  restoreBackup,
} from '@/services/backup';
import { withExternalActivity } from '@/services/externalActivity';
import { useSettingsStore } from '@/stores/settingsStore';

export type {
  BackupBundle,
  BackupDestination,
  BackupErrorReason,
  BundleCounts,
  ImportMode,
} from '@/services/backup';
export { MIN_PASSPHRASE_LENGTH } from '@/services/backup';

export function backupErrorReason(error: unknown): BackupErrorReason | null {
  return error instanceof BackupError ? error.reason : null;
}

/** Export / import of encrypted `.vaultlet` backups. */
export function useBackup() {
  const queryClient = useQueryClient();
  const setLastBackupAt = useSettingsStore((state) => state.setLastBackupAt);

  const exportBackupFile = useCallback(
    async (passphrase: string, destination: BackupDestination): Promise<ExportResult> => {
      const result = await withExternalActivity(() => exportBackup(passphrase, destination));
      if (result.saved) setLastBackupAt(new Date().toISOString());
      return result;
    },
    [setLastBackupAt],
  );

  const pickFile = useCallback(() => withExternalActivity(pickBackupFile), []);

  const restore = useCallback(
    async (bundle: BackupBundle, mode: ImportMode): Promise<BundleCounts> => {
      const added = restoreBackup(bundle, mode);
      // Everything may have changed; reminders resync when the lists refetch.
      await queryClient.invalidateQueries();
      return added;
    },
    [queryClient],
  );

  return { exportBackupFile, pickFile, open: openBackup, restore, count: countBundle };
}
