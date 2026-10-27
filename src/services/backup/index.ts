import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, type FileHandle, FileMode } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { consumeGrant, type StepUpGrant } from '../auth/policy';
import { onVaultLock } from '../auth/vault';
import { BACKUP_KDF_PARAMS, base64ToBytes, bytesToBase64, wipeBytes } from '../crypto';
import { getDatabase } from '../db/client';
import {
  beginStaging,
  discardStagedFiles,
  type FileVariant,
  hasStagedFiles,
  readEncryptedFile,
  settleStagedFiles,
  stageEncryptedFileAs,
} from '../storage/encryptedFileStore';
import { createTempFile, deleteCaptureFile, deleteTempFile } from '../storage/tempFiles';
import {
  applyBundle,
  applyStreamedBundle,
  type BackupBundle,
  type BundleCounts,
  type BundleFileIO,
  type BundleManifest,
  collectManifest,
  countBundle,
  type ImportMode,
  liveFileIds,
  parseBundle,
  parseManifest,
} from './bundle';
import {
  BackupError,
  decryptBackup,
  MAX_HEADER_LENGTH,
  parseHeader,
  STREAM_FORMAT_VERSION,
} from './format';
import {
  type ByteSink,
  type ByteSource,
  createBackupWriter,
  openStreamedBackup,
  resumeBackup,
} from './stream';

export type { BackupBundle, BundleCounts, ImportMode } from './bundle';
export { backupJobNotice, type BackupJobKind } from './jobNotice';
export { BackupError, type BackupErrorReason, MIN_PASSPHRASE_LENGTH } from './format';

export const BACKUP_EXTENSION = 'vaultlet';
/** Old single-buffer (v1) backups are read whole, so their size stays capped. */
const MAX_V1_BACKUP_BYTES = 512 * 1024 * 1024;

const vaultFileIO: BundleFileIO = {
  async read(id, variant) {
    const bytes = await readEncryptedFile(id, variant);
    const base64 = bytesToBase64(bytes);
    wipeBytes(bytes);
    return base64;
  },
  begin: beginStaging,
  stage(file) {
    const data = base64ToBytes(file.data);
    const thumb = file.thumb ? base64ToBytes(file.thumb) : null;
    try {
      stageEncryptedFileAs(file.id, data, thumb ?? undefined);
    } finally {
      wipeBytes(data);
      if (thumb) wipeBytes(thumb);
    }
  },
  stageBytes(id, data, thumb) {
    stageEncryptedFileAs(id, data, thumb ?? undefined);
  },
  discard: discardStagedFiles,
  settle: settleStagedFiles,
};

function backupFileName(now = new Date()): string {
  const date = now.toISOString().slice(0, 10);
  return `Vaultlet backup ${date}.${BACKUP_EXTENSION}`;
}

export type BackupDestination = 'folder' | 'share';

/** Files done out of all files, while a backup is written or restored. */
export type BackupProgress = (done: number, total: number) => void;

export interface ExportResult {
  counts: BundleCounts;
  /** False when the user backed out of the folder picker (nothing was written). */
  saved: boolean;
}

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

const sourceOf = (handle: FileHandle): ByteSource => ({
  read: (length) => handle.readBytes(length),
});

/** Streams the whole vault into `sink`: one file in memory at a time. */
async function writeVault(
  sink: ByteSink,
  passphrase: string,
  onProgress?: BackupProgress,
): Promise<BundleCounts> {
  const manifest = collectManifest(getDatabase());
  const writer = await createBackupWriter(sink, passphrase, BACKUP_KDF_PARAMS);
  try {
    writer.manifest(manifest);
    const total = manifest.files.length;
    onProgress?.(0, total);
    for (let index = 0; index < total; index++) {
      const file = manifest.files[index]!;
      const variants: FileVariant[] = file.hasThumbnail ? ['original', 'thumb'] : ['original'];
      for (const variant of variants) {
        const bytes = await readEncryptedFile(file.id, variant);
        try {
          writer.part(bytes, variant);
        } finally {
          wipeBytes(bytes);
        }
      }
      onProgress?.(index + 1, total);
      await yieldToUi();
    }
    writer.finish(total);
  } finally {
    writer.dispose();
  }
  return countBundle(manifest);
}

/** Writes the backup into `file`; on any failure the partial file is deleted. */
async function writeVaultTo(
  file: File,
  passphrase: string,
  onProgress?: BackupProgress,
): Promise<BundleCounts> {
  let handle: FileHandle | null = null;
  try {
    let sink: ByteSink;
    if (file.uri.startsWith('content://')) {
      // A file in a folder the user picked (Storage Access Framework). A FileHandle on
      // one fails part-way ("Bad file descriptor"): append each frame instead.
      sink = { write: (bytes) => file.write(bytes, { append: true }) };
    } else {
      const open = file.open(FileMode.Truncate);
      handle = open;
      sink = { write: (bytes) => open.writeBytes(bytes) };
    }
    const counts = await writeVault(sink, passphrase, onProgress);
    handle?.close();
    handle = null;
    return counts;
  } catch (error) {
    handle?.close();
    try {
      if (file.exists) file.delete();
    } catch {
      // A partial backup can't be opened anyway (no end frame).
    }
    throw error;
  }
}

/**
 * Encrypts the whole vault with the passphrase, streamed straight into the file (see
 * stream.ts). Needs an 'export.backup' step-up grant (the vault PIN): a backup carries
 * every secret, so it is gated at least as strongly as revealing any single one.
 * - folder: the user picks a folder (Android Storage Access Framework) and the file is
 *   written there directly, so we know it really was saved.
 * - share: hands the file to the share sheet (Drive, Files, send to self); the temp
 *   copy is deleted afterwards.
 * Locking the vault part-way stops it (the vault key is gone) and deletes the file.
 */
export async function exportBackup(
  passphrase: string,
  destination: BackupDestination,
  grant: StepUpGrant | null,
  onProgress?: BackupProgress,
): Promise<ExportResult> {
  consumeGrant(grant, 'export.backup');
  if (destination === 'folder') {
    let folder: Directory;
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch {
      return { counts: { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 }, saved: false };
    }
    const file = folder.createFile(backupFileName(), 'application/octet-stream');
    return { counts: await writeVaultTo(file, passphrase, onProgress), saved: true };
  }

  const file = createTempFile(backupFileName());
  try {
    const counts = await writeVaultTo(file, passphrase, onProgress);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/octet-stream',
      dialogTitle: 'Save your Vaultlet backup',
    });
    return { counts, saved: true };
  } finally {
    deleteTempFile(file);
  }
}

/** A backup file the user picked: a private copy in the cache, not yet decrypted. */
export interface PickedBackup {
  uri: string;
  version: number;
}

/** Lets the user pick a backup file. Null when cancelled. Throws if it isn't a backup. */
export async function pickBackupFile(): Promise<PickedBackup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const uri = result.assets[0]!.uri;
  try {
    const file = new File(uri);
    const handle = file.open(FileMode.ReadOnly);
    let start: Uint8Array;
    try {
      start = handle.readBytes(MAX_HEADER_LENGTH);
    } finally {
      handle.close();
    }
    const { version } = parseHeader(start);
    if (version !== STREAM_FORMAT_VERSION && file.size > MAX_V1_BACKUP_BYTES) {
      throw new BackupError('not-a-backup');
    }
    return { uri, version };
  } catch (error) {
    deleteCaptureFile(uri);
    throw error instanceof BackupError ? error : new BackupError('not-a-backup');
  }
}

/** Deletes the private copy of a picked backup (cancelled, or restored). */
export function discardPickedBackup(picked: PickedBackup): void {
  deleteCaptureFile(picked.uri);
}

/**
 * An unlocked backup, ready to restore. A streamed one keeps its key (not the
 * passphrase) until `close`, so restoring can be retried; locking the vault closes it.
 */
export type OpenedBackup = { counts: BundleCounts; exportedAt: string; close(): void } & (
  | { kind: 'bundle'; bundle: BackupBundle }
  | { kind: 'stream'; manifest: BundleManifest; uri: string; key: Uint8Array }
);

const openBackups = new Set<OpenedBackup>();
onVaultLock(() => {
  for (const opened of [...openBackups]) opened.close();
});

/** Checks the passphrase and reads what's inside. Throws `BackupError` (wrong passphrase…). */
export async function openBackup(picked: PickedBackup, passphrase: string): Promise<OpenedBackup> {
  if (picked.version !== STREAM_FORMAT_VERSION) {
    const bundle = parseBundle(await decryptBackup(await new File(picked.uri).bytes(), passphrase));
    if (!bundle) throw new BackupError('invalid-contents');
    return {
      kind: 'bundle',
      bundle,
      counts: countBundle(bundle),
      exportedAt: bundle.exportedAt,
      close: () => {},
    };
  }

  const handle = new File(picked.uri).open(FileMode.ReadOnly);
  let key: Uint8Array;
  let manifest: BundleManifest | null;
  try {
    const opened = await openStreamedBackup(sourceOf(handle), passphrase);
    key = opened.key;
    manifest = parseManifest(opened.manifest);
  } finally {
    handle.close();
  }
  if (!manifest) {
    wipeBytes(key);
    throw new BackupError('invalid-contents');
  }
  const opened: OpenedBackup = {
    kind: 'stream',
    manifest,
    uri: picked.uri,
    key,
    counts: countBundle(manifest),
    exportedAt: manifest.exportedAt,
    close() {
      wipeBytes(key);
      openBackups.delete(opened);
    },
  };
  openBackups.add(opened);
  return opened;
}

export { countBundle };

/**
 * Restores into the open vault. Crash-safe: see `applyBundle`. Replacing the vault
 * needs a 'restore.replace' step-up grant; merging only adds.
 */
export async function restoreBackup(
  opened: OpenedBackup,
  mode: ImportMode,
  grant?: StepUpGrant | null,
  onProgress?: BackupProgress,
): Promise<BundleCounts> {
  if (mode === 'replace') consumeGrant(grant, 'restore.replace');
  const db = getDatabase();
  // A restore that was cut short earlier is finished before a new one starts.
  settleStagedFiles(liveFileIds(db));
  if (opened.kind === 'bundle') return applyBundle(db, opened.bundle, mode, vaultFileIO);

  if (!openBackups.has(opened)) throw new BackupError('closed'); // e.g. the vault locked
  const handle = new File(opened.uri).open(FileMode.ReadOnly);
  try {
    const files = resumeBackup(sourceOf(handle), opened.key);
    return await applyStreamedBundle(db, opened.manifest, mode, vaultFileIO, files, onProgress);
  } finally {
    handle.close();
  }
}

/** Finishes a restore that was interrupted after its records committed. Run on unlock. */
export function settleInterruptedRestore(): void {
  if (hasStagedFiles()) settleStagedFiles(liveFileIds(getDatabase()));
}
