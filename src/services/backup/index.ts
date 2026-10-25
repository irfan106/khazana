import * as DocumentPicker from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { consumeGrant, type StepUpGrant } from '../auth/policy';
import { BACKUP_KDF_PARAMS, base64ToBytes, bytesToBase64, wipeBytes } from '../crypto';
import { getDatabase } from '../db/client';
import {
  beginStaging,
  discardStagedFiles,
  hasStagedFiles,
  readEncryptedFile,
  settleStagedFiles,
  stageEncryptedFileAs,
} from '../storage/encryptedFileStore';
import { deleteCaptureFile, deleteTempFile, writeTempFile } from '../storage/tempFiles';
import { vaultNames } from '../../utils/passphrase';
import {
  applyBundle,
  type BackupBundle,
  type BundleCounts,
  type BundleFileIO,
  collectBundle,
  countBundle,
  type ImportMode,
  liveFileIds,
  parseBundle,
} from './bundle';
import { BackupError, decryptBackup, encryptBackup, looksLikeBackup } from './format';

export type { BackupBundle, BundleCounts, ImportMode } from './bundle';
export { BackupError, type BackupErrorReason, MIN_PASSPHRASE_LENGTH } from './format';

export const BACKUP_EXTENSION = 'vaultlet';
const MAX_BACKUP_BYTES = 512 * 1024 * 1024;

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
    const thumb = file.thumb ? base64ToBytes(file.thumb) : undefined;
    try {
      stageEncryptedFileAs(file.id, data, thumb);
    } finally {
      wipeBytes(data);
      if (thumb) wipeBytes(thumb);
    }
  },
  discard: discardStagedFiles,
  settle: settleStagedFiles,
};

function backupFileName(now = new Date()): string {
  const date = now.toISOString().slice(0, 10);
  return `Vaultlet backup ${date}.${BACKUP_EXTENSION}`;
}

export type BackupDestination = 'folder' | 'share';

export interface ExportResult {
  counts: BundleCounts;
  /** False when the user backed out of the folder picker (nothing was written). */
  saved: boolean;
}

async function buildBackup(passphrase: string) {
  const bundle = await collectBundle(getDatabase(), vaultFileIO);
  const names = vaultNames(bundle.profiles, bundle.cards, bundle.documents, bundle.accounts);
  return {
    counts: countBundle(bundle),
    bytes: await encryptBackup(bundle, passphrase, BACKUP_KDF_PARAMS, names),
  };
}

/**
 * Encrypts the whole vault with the passphrase. Needs an 'export.backup' step-up grant
 * (the vault PIN): a backup carries every secret, so it is gated at least as strongly
 * as revealing any single one.
 * - folder: the user picks a folder (Android Storage Access Framework) and the file is
 *   written there directly, so we know it really was saved.
 * - share: hands the file to the share sheet (Drive, Files, send to self); the temp
 *   copy is deleted afterwards.
 */
export async function exportBackup(
  passphrase: string,
  destination: BackupDestination,
  grant: StepUpGrant | null,
): Promise<ExportResult> {
  consumeGrant(grant, 'export.backup');
  if (destination === 'folder') {
    let folder: Directory;
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch {
      return { counts: { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 }, saved: false };
    }
    const { counts, bytes } = await buildBackup(passphrase);
    const file = folder.createFile(backupFileName(), 'application/octet-stream');
    file.write(bytes);
    return { counts, saved: true };
  }

  const { counts, bytes } = await buildBackup(passphrase);
  const file = writeTempFile(bytes, backupFileName());
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/octet-stream',
      dialogTitle: 'Save your Vaultlet backup',
    });
  } finally {
    deleteTempFile(file);
  }
  return { counts, saved: true };
}

/** Lets the user pick a backup file. Null when cancelled. Throws if it isn't a backup. */
export async function pickBackupFile(): Promise<Uint8Array | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const uri = result.assets[0]!.uri;
  try {
    const file = new File(uri);
    if (file.size > MAX_BACKUP_BYTES) throw new BackupError('not-a-backup');
    const bytes = await file.bytes();
    if (!looksLikeBackup(bytes)) throw new BackupError('not-a-backup');
    return bytes;
  } finally {
    deleteCaptureFile(uri);
  }
}

/** Decrypts and validates. Throws `BackupError` (wrong passphrase, damaged file…). */
export async function openBackup(bytes: Uint8Array, passphrase: string): Promise<BackupBundle> {
  const bundle = parseBundle(await decryptBackup(bytes, passphrase));
  if (!bundle) throw new BackupError('invalid-contents');
  return bundle;
}

export { countBundle };

/**
 * Restores into the open vault. Crash-safe: see `applyBundle`. Replacing the vault
 * needs a 'restore.replace' step-up grant; merging only adds.
 */
export function restoreBackup(
  bundle: BackupBundle,
  mode: ImportMode,
  grant?: StepUpGrant | null,
): BundleCounts {
  if (mode === 'replace') consumeGrant(grant, 'restore.replace');
  const db = getDatabase();
  // A restore that was cut short earlier is finished before a new one starts.
  settleStagedFiles(liveFileIds(db));
  return applyBundle(db, bundle, mode, vaultFileIO);
}

/** Finishes a restore that was interrupted after its records committed. Run on unlock. */
export function settleInterruptedRestore(): void {
  if (hasStagedFiles()) settleStagedFiles(liveFileIds(getDatabase()));
}
