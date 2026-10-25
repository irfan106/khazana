import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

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
import { vaultNames } from '@/utils/passphrase';

import { useAccounts } from './useAccounts';
import { useCards } from './useCards';
import { useDocuments } from './useDocuments';
import { useProfiles } from './useProfiles';
import { useStepUp } from './useStepUp';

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

const NO_COUNTS: BundleCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };

/** Export / import of encrypted `.vaultlet` backups. */
export function useBackup() {
  const queryClient = useQueryClient();
  const setLastBackupAt = useSettingsStore((state) => state.setLastBackupAt);
  const stepUp = useStepUp();

  /** Asks for the vault PIN first; `saved: false` when cancelled at any step. */
  const exportBackupFile = useCallback(
    async (passphrase: string, destination: BackupDestination): Promise<ExportResult> => {
      const grant = await stepUp('export.backup', 'Back up everything in your vault');
      if (!grant) return { counts: NO_COUNTS, saved: false };
      const result = await withExternalActivity(() => exportBackup(passphrase, destination, grant));
      if (result.saved) setLastBackupAt(new Date().toISOString());
      return result;
    },
    [setLastBackupAt, stepUp],
  );

  const pickFile = useCallback(() => withExternalActivity(pickBackupFile), []);

  /** Replacing asks for the vault PIN first; null when cancelled. */
  const restore = useCallback(
    async (bundle: BackupBundle, mode: ImportMode): Promise<BundleCounts | null> => {
      const grant =
        mode === 'replace'
          ? await stepUp('restore.replace', 'Replace your vault with this backup')
          : null;
      if (mode === 'replace' && !grant) return null;
      try {
        return restoreBackup(bundle, mode, grant);
      } finally {
        // Everything may have changed (even when only the files are still pending);
        // reminders resync when the lists refetch.
        await queryClient.invalidateQueries();
      }
    },
    [queryClient, stepUp],
  );

  // The owner's names: the passphrase meter treats a passphrase built from them as weak,
  // the same check the export itself enforces.
  const { data: profiles = [] } = useProfiles();
  const { data: cards = [] } = useCards();
  const { data: documents = [] } = useDocuments();
  const { data: accounts = [] } = useAccounts();
  const ownerNames = useMemo(
    () => vaultNames(profiles, cards, documents, accounts),
    [profiles, cards, documents, accounts],
  );

  return {
    exportBackupFile,
    pickFile,
    open: openBackup,
    restore,
    count: countBundle,
    ownerNames,
  };
}
