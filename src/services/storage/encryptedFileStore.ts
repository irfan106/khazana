import { Directory, File, Paths } from 'expo-file-system';

import { open, randomId, requireSessionKey, seal } from '../crypto';

/**
 * Document images / PDFs, sealed with the vault DEK (AES-256-GCM).
 * Layout: <documents>/vault/<id>.bin (+ <id>.thumb.bin). The id and variant are
 * bound as associated data, so blobs can't be swapped between records or variants.
 */
const VAULT_DIR_NAME = 'vault';

export type FileVariant = 'original' | 'thumb';

const fileAad = (id: string, variant: FileVariant) =>
  variant === 'original' ? `vaultlet.file.v1:${id}` : `vaultlet.file.v1:${id}:${variant}`;

function vaultDirectory(): Directory {
  const directory = new Directory(Paths.document, VAULT_DIR_NAME);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function blobFile(id: string, variant: FileVariant): File {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid file id.');
  const suffix = variant === 'original' ? '' : `.${variant}`;
  return new File(vaultDirectory(), `${id}${suffix}.bin`);
}

export interface StoredFile {
  id: string;
  /** Plaintext size in bytes. */
  size: number;
}

function writeVariant(id: string, variant: FileVariant, plaintext: Uint8Array): void {
  const file = blobFile(id, variant);
  file.create({ overwrite: true });
  file.write(seal(requireSessionKey(), plaintext, fileAad(id, variant)));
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
  return open(requireSessionKey(), sealed, fileAad(id, variant));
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
}
