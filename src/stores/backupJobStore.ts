import { create } from 'zustand';

import type { BackupJobKind } from '@/services/backup';

export type { BackupJobKind };

/** A backup or restore that is running. Progress counts files. In memory only. */
export interface BackupJob {
  kind: BackupJobKind;
  done: number;
  /** 0 until the number of files is known. */
  total: number;
}

interface BackupJobState {
  job: BackupJob | null;
  start: (kind: BackupJobKind) => void;
  progress: (done: number, total: number) => void;
  end: () => void;
}

/**
 * Lives outside the backup screen, so leaving the screen doesn't lose a running job and
 * coming back shows its progress.
 */
export const useBackupJobStore = create<BackupJobState>()((set) => ({
  job: null,
  start: (kind) => set({ job: { kind, done: 0, total: 0 } }),
  progress: (done, total) =>
    set((state) => (state.job ? { job: { ...state.job, done, total } } : {})),
  end: () => set({ job: null }),
}));
