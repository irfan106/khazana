import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { AppState } from 'react-native';

import {
  type BackupDestination,
  BackupError,
  type BackupErrorReason,
  type BackupJobKind,
  backupJobNotice,
  type BackupProgress,
  type BundleCounts,
  discardPickedBackup,
  exportBackup,
  type ExportResult,
  type ImportMode,
  openBackup,
  type OpenedBackup,
  pickBackupFile,
  restoreBackup,
} from '@/services/backup';
import { withExternalActivity } from '@/services/externalActivity';
import { useBackupJobStore } from '@/stores/backupJobStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { vaultNames } from '@/utils/passphrase';

import { useAccounts } from './useAccounts';
import { useCards } from './useCards';
import { useDocuments } from './useDocuments';
import { useProfiles } from './useProfiles';
import { useStepUp } from './useStepUp';

export type {
  BackupDestination,
  BackupErrorReason,
  BackupJobKind,
  BundleCounts,
  ImportMode,
  OpenedBackup,
  PickedBackup,
} from '@/services/backup';
export { MIN_PASSPHRASE_LENGTH } from '@/services/backup';

export function backupErrorReason(error: unknown): BackupErrorReason | null {
  return error instanceof BackupError ? error.reason : null;
}

const NO_COUNTS: BundleCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Export / import of encrypted `.vaultlet` backups. */
export function useBackup() {
  const queryClient = useQueryClient();
  const setLastBackupAt = useSettingsStore((state) => state.setLastBackupAt);
  const stepUp = useStepUp();
  const job = useBackupJobStore((state) => state.job);

  /**
   * Runs a backup / restore as the one job: progress in the job store (the screen can be
   * left and come back) and in a notification. The result is a notification only when
   * the app isn't in front; otherwise the screen's toast says it.
   */
  const runJob = useCallback(
    async <T>(
      kind: BackupJobKind,
      task: (onProgress: BackupProgress) => Promise<T>,
      describe: (result: T) => string | null,
      failure: string,
    ): Promise<T> => {
      const store = useBackupJobStore.getState();
      store.start(kind);
      const notice = backupJobNotice(kind);
      let shown = false;
      const away = () => AppState.currentState !== 'active';
      try {
        const result = await task((done, total) => {
          useBackupJobStore.getState().progress(done, total);
          shown = true;
          notice.progress(done, total);
        });
        const text = describe(result);
        if (shown || text) notice.finish(true, text ?? '', text != null && away());
        return result;
      } catch (error) {
        if (error instanceof BackupError && error.reason === 'files-pending') {
          notice.finish(true, 'Some files finish loading the next time you unlock.', away());
        } else {
          notice.finish(false, failure, away());
        }
        throw error;
      } finally {
        useBackupJobStore.getState().end();
      }
    },
    [],
  );

  /** Asks for the vault PIN first; `saved: false` when cancelled at any step. */
  const exportBackupFile = useCallback(
    async (passphrase: string, destination: BackupDestination): Promise<ExportResult> => {
      if (useBackupJobStore.getState().job) return { counts: NO_COUNTS, saved: false };
      const grant = await stepUp('export.backup', 'Back up everything in your vault');
      if (!grant) return { counts: NO_COUNTS, saved: false };
      const result = await runJob(
        'export',
        (onProgress) =>
          withExternalActivity(() => exportBackup(passphrase, destination, grant, onProgress)),
        (done) =>
          done.saved
            ? `${plural(done.counts.cards, 'card')}, ${plural(done.counts.documents, 'document')}`
            : null,
        'Open Vaultlet to try again.',
      );
      if (result.saved) setLastBackupAt(new Date().toISOString());
      return result;
    },
    [runJob, setLastBackupAt, stepUp],
  );

  const pickFile = useCallback(() => withExternalActivity(pickBackupFile), []);

  /** Replacing asks for the vault PIN first; null when cancelled. */
  const restore = useCallback(
    async (opened: OpenedBackup, mode: ImportMode): Promise<BundleCounts | null> => {
      if (useBackupJobStore.getState().job) return null;
      const grant =
        mode === 'replace'
          ? await stepUp('restore.replace', 'Replace your vault with this backup')
          : null;
      if (mode === 'replace' && !grant) return null;
      try {
        return await runJob(
          'restore',
          (onProgress) => restoreBackup(opened, mode, grant, onProgress),
          (added) =>
            mode === 'replace'
              ? 'Everything from the backup is back.'
              : `Added ${plural(added.cards, 'card')} and ${plural(added.documents, 'document')}.`,
          'Nothing was changed.',
        );
      } finally {
        // Everything may have changed (even when only the files are still pending);
        // reminders resync when the lists refetch.
        await queryClient.invalidateQueries();
      }
    },
    [queryClient, runJob, stepUp],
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
    /** The backup or restore running now (also when started from an earlier visit). */
    job,
    pickFile,
    open: openBackup,
    discard: discardPickedBackup,
    restore,
    ownerNames,
  };
}
