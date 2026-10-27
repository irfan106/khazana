import {
  cancelProgressNotification,
  finishProgressNotification,
  showProgressNotification,
} from '../../../modules/progress-notification';

export type BackupJobKind = 'export' | 'restore';

const TITLES: Record<BackupJobKind, string> = {
  export: 'Backing up Vaultlet',
  restore: 'Restoring your vault',
};

/** Notification updates are throttled; the last one always goes through. */
const UPDATE_EVERY_MS = 400;

/**
 * The progress notification for one backup or restore. It only ever says how far the
 * job is ("34 of 120 files") or how it ended, never what's in the vault.
 */
export function backupJobNotice(kind: BackupJobKind) {
  let lastUpdate = 0;
  return {
    progress(done: number, total: number) {
      const now = Date.now();
      if (done < total && now - lastUpdate < UPDATE_EVERY_MS) return;
      lastUpdate = now;
      showProgressNotification(TITLES[kind], `${done} of ${total} files`, done, total);
    },
    /** `notify` false (the app is in front, a toast says it): just clears the bar. */
    finish(success: boolean, text: string, notify: boolean) {
      if (!notify) {
        cancelProgressNotification();
        return;
      }
      const title = success
        ? kind === 'export'
          ? 'Backup saved'
          : 'Vault restored'
        : kind === 'export'
          ? "Backup didn't finish"
          : "Restore didn't finish";
      finishProgressNotification(title, text, success);
    },
  };
}
