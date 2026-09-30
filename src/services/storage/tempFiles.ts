import { Directory, File, Paths } from 'expo-file-system';

import { randomId } from '../crypto';

/**
 * Short-lived plaintext files for things that need a real path (PDF viewer, share sheet).
 * Purged on viewer close, on every vault lock, and on app start.
 */
const TEMP_DIR_NAME = 'khazana-tmp';

function tempDirectory(): Directory {
  const directory = new Directory(Paths.cache, TEMP_DIR_NAME);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

export function writeTempFile(bytes: Uint8Array, extension: string): File {
  const safeExtension = extension.replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'bin';
  const file = new File(tempDirectory(), `${randomId()}.${safeExtension}`);
  file.create({ overwrite: true });
  file.write(bytes);
  return file;
}

export function deleteTempFile(file: File): void {
  if (file.exists) file.delete();
}

export function purgeTempFiles(): void {
  const directory = new Directory(Paths.cache, TEMP_DIR_NAME);
  if (directory.exists) directory.delete();
}
