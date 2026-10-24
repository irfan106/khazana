import { Directory, File, Paths } from 'expo-file-system';

import { open, randomId, seal, withSessionKey } from '../crypto';

/**
 * Document images / PDFs, sealed with the vault DEK (AES-256-GCM).
 * Layout: <documents>/vault/<id>.bin (+ <id>.thumb.bin). The id and variant are
 * bound as associated data, so blobs can't be swapped between records or variants.
 */
const VAULT_DIR_NAME = 'vault';
/** Restored blobs wait here until the database rows that name them have committed. */
const STAGING_DIR_NAME = 'vault-staging';
/** Present in the staging folder when settling should also drop blobs no row names. */
const SWEEP_MARKER = 'sweep';
const BLOB_NAME = /^([0-9a-f-]{36})(.thumb)?.bin$/i;

export type FileVariant = 'original' | 'thumb';

const fileAad = (id: string, variant: FileVariant) =>
  variant === 'original' ? `vaultlet.file.v1:${id}` : `vaultlet.file.v1:${id}:${variant}`;

function vaultDirectory(): Directory {
  const directory = new Directory(Paths.document, VAULT_DIR_NAME);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function blobFile(id: string, variant: FileVariant, directory = vaultDirectory()): File {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid file id.');
  const suffix = variant === 'original' ? '' : `.${variant}`;
  return new File(directory, `${id}${suffix}.bin`);
}

export interface StoredFile {
  id: string;
  /** Plaintext size in bytes. */
  size: number;
}

function writeVariant(
  id: string,
  variant: FileVariant,
  plaintext: Uint8Array,
  directory?: Directory,
): void {
  const file = blobFile(id, variant, directory);
  file.create({ overwrite: true });
  file.write(withSessionKey((dek) => seal(dek, plaintext, fileAad(id, variant))));
}

/** Stores a blob (and optionally its thumbnail) under a fresh id. */
export function writeEncryptedFile(plaintext: Uint8Array, thumbnail?: Uint8Array): StoredFile {
  return writeEncryptedFileAs(randomId(), plaintext, thumbnail);
}

/** Stores a blob under a known id (backup restore keeps ids stable). */
export function writeEncryptedFileAs(
  id: string,
  plaintext: Uint8Array,
  thumbnail?: Uint8Array,
): StoredFile {
  writeVariant(id, 'original', plaintext);
  if (thumbnail) writeVariant(id, 'thumb', thumbnail);
  return { id, size: plaintext.length };
}

/** Decrypts into memory. Never writes plaintext to disk. */
export async function readEncryptedFile(
  id: string,
  variant: FileVariant = 'original',
): Promise<Uint8Array> {
  const sealed = await blobFile(id, variant).bytes();
  return withSessionKey((dek) => open(dek, sealed, fileAad(id, variant)));
}

/** Removes the blob and its thumbnail. */
export function deleteEncryptedFile(id: string): void {
  for (const variant of ['original', 'thumb'] as const) {
    const file = blobFile(id, variant);
    if (file.exists) file.delete();
  }
}

/** Irreversible: removes every stored blob. */
export function deleteAllEncryptedFiles(): void {
  const directory = new Directory(Paths.document, VAULT_DIR_NAME);
  if (directory.exists) directory.delete();
  discardStagedFiles();
}

/*
 * Staged writes (backup restore). Blobs are sealed into a staging folder while the
 * restore's database transaction runs, and only moved into the vault once it has
 * committed. The database decides what is live, so settling is safe to repeat: after a
 * crash, the next unlock settles whatever was left.
 */

const stagingDirectory = () => new Directory(Paths.document, STAGING_DIR_NAME);

/**
 * Starts a fresh staging area. With `sweep` (a "replace" restore), settling also
 * deletes the vault blobs that no database row names any more.
 */
export function beginStaging(sweep: boolean): void {
  const staging = stagingDirectory();
  if (staging.exists) staging.delete();
  staging.create({ intermediates: true });
  if (sweep) new File(staging, SWEEP_MARKER).create();
}

/** Seals a blob into the staging area under a known id. */
export function stageEncryptedFileAs(id: string, plaintext: Uint8Array, thumbnail?: Uint8Array) {
  const staging = stagingDirectory();
  writeVariant(id, 'original', plaintext, staging);
  if (thumbnail) writeVariant(id, 'thumb', thumbnail, staging);
}

/** Throws away everything staged (the restore never committed). */
export function discardStagedFiles(): void {
  const staging = stagingDirectory();
  if (staging.exists) staging.delete();
}

export function hasStagedFiles(): boolean {
  return stagingDirectory().exists;
}

/**
 * Moves the staged blobs that `liveIds` (the file ids in the database) names into the
 * vault, drops the rest, and — after a replace — deletes vault blobs no row names.
 */
export function settleStagedFiles(liveIds: ReadonlySet<string>): void {
  const staging = stagingDirectory();
  if (!staging.exists) return;
  const sweep = new File(staging, SWEEP_MARKER).exists;
  const vault = vaultDirectory();
  const liveId = (name: string) => {
    const id = BLOB_NAME.exec(name)?.[1];
    return id != null && liveIds.has(id);
  };

  for (const entry of staging.list()) {
    if (entry instanceof File && liveId(entry.name)) {
      entry.moveSync(new File(vault, entry.name), { overwrite: true });
    }
  }
  if (sweep) {
    for (const entry of vault.list()) {
      if (entry instanceof File && BLOB_NAME.test(entry.name) && !liveId(entry.name)) {
        entry.delete();
      }
    }
  }
  staging.delete();
}
