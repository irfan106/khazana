import { Directory, File, Paths } from 'expo-file-system';

import { randomId } from '../crypto';

/**
 * Short-lived plaintext files for things that need a real path (PDF viewer, share sheet).
 * Purged on viewer close, on every vault lock, and on app start.
 */
const TEMP_DIR_NAME = 'vaultlet-tmp';

/**
 * Cache folders where pickers / the scanner / the image manipulator drop their
 * plaintext output. We delete each file right after importing it; these sweeps
 * catch anything left behind by a crash or a cancelled import.
 */
const CAPTURE_CACHE_DIRS = [
  'ImagePicker',
  'ImageManipulator',
  'DocumentPicker',
  'mlkit_docscan_ui_client',
  'Camera',
];

function tempDirectory(): Directory {
  const directory = new Directory(Paths.cache, TEMP_DIR_NAME);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function safeName(name: string): string {
  return (
    name
      .replace(/[^\w .()-]/g, '')
      .trim()
      .slice(0, 60) || 'file'
  );
}

/**
 * Writes plaintext to a fresh temp folder. `name` (e.g. "Passport.pdf") is what the
 * share sheet shows; the random folder keeps names from colliding.
 */
export function writeTempFile(bytes: Uint8Array, name: string): File {
  const file = createTempFile(name);
  file.write(bytes);
  return file;
}

/** An empty temp file, for writing in pieces (see `writeTempFile`). */
export function createTempFile(name: string): File {
  const folder = new Directory(tempDirectory(), randomId());
  folder.create({ idempotent: true });
  const file = new File(folder, safeName(name));
  file.create({ overwrite: true });
  return file;
}

export function deleteTempFile(file: File): void {
  if (file.exists) file.delete();
  const folder = file.parentDirectory;
  if (folder.exists && folder.name !== TEMP_DIR_NAME && folder.list().length === 0) folder.delete();
}

/** Deletes a file handed back by a picker / scanner / manipulator. Ignores foreign paths. */
export function deleteCaptureFile(uri: string): void {
  if (!uri.startsWith(Paths.cache.uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Best effort: the start-up / lock sweep removes it later.
  }
}

export function purgeTempFiles(): void {
  for (const name of [TEMP_DIR_NAME, ...CAPTURE_CACHE_DIRS]) {
    const directory = new Directory(Paths.cache, name);
    try {
      if (directory.exists) directory.delete();
    } catch {
      // A file still open by the viewer; the next sweep gets it.
    }
  }
}
