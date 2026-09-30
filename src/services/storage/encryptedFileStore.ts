import { Directory, File, Paths } from 'expo-file-system';

import { open, randomId, requireSessionKey, seal } from '../crypto';

/**
 * Document images / PDFs, sealed with the vault DEK (AES-256-GCM).
 * Layout: <documents>/vault/<id>.bin — the id is bound as associated data,
 * so blobs can't be swapped between records.
 */
const VAULT_DIR_NAME = 'vault';

const fileAad = (id: string) => `khazana.file.v1:${id}`;

function vaultDirectory(): Directory {
  const directory = new Directory(Paths.document, VAULT_DIR_NAME);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function blobFile(id: string): File {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid file id.');
  return new File(vaultDirectory(), `${id}.bin`);
}

export interface StoredFile {
  id: string;
  /** Plaintext size in bytes. */
  size: number;
}

export function writeEncryptedFile(plaintext: Uint8Array): StoredFile {
  const id = randomId();
  const file = blobFile(id);
  file.create({ overwrite: true });
  file.write(seal(requireSessionKey(), plaintext, fileAad(id)));
  return { id, size: plaintext.length };
}

/** Decrypts into memory. Never writes plaintext to disk. */
export async function readEncryptedFile(id: string): Promise<Uint8Array> {
  const sealed = await blobFile(id).bytes();
  return open(requireSessionKey(), sealed, fileAad(id));
}

export function deleteEncryptedFile(id: string): void {
  const file = blobFile(id);
  if (file.exists) file.delete();
}

/** Irreversible: removes every stored blob. */
export function deleteAllEncryptedFiles(): void {
  const directory = new Directory(Paths.document, VAULT_DIR_NAME);
  if (directory.exists) directory.delete();
}
