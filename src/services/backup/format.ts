import { gunzipSync, gzipSync } from 'fflate';

import {
  BACKUP_KDF_PARAMS,
  bytesToHex,
  bytesToUtf8,
  concatBytes,
  DecryptionError,
  deriveKey,
  type KdfParams,
  open,
  randomBytes,
  seal,
  utf8ToBytes,
  wipeBytes,
} from '../crypto';
import { isStrongBackupPassphrase } from '../../utils/passphrase';

/**
 * `.vaultlet` backup file (PLAN §5.4):
 *
 *   magic "VLT1" | version:1 | kdfLength:2 (BE) | kdf JSON | salt:16 | sealed box
 *   sealed box = AES-256-GCM( gzip( JSON bundle ) ), see crypto/aes.ts
 *
 * The whole header is bound as associated data, so editing the KDF params or salt
 * makes decryption fail instead of silently weakening the file.
 */
const MAGIC = utf8ToBytes('VLT1');
const FORMAT_VERSION = 1;
const SALT_LENGTH = 16;
export const MIN_PASSPHRASE_LENGTH = 8;

export type BackupErrorReason =
  | 'not-a-backup'
  | 'unsupported-version'
  | 'wrong-passphrase'
  | 'invalid-contents'
  /** The passphrase is too easy to guess (see utils/passphrase MIN_BACKUP_STRENGTH). */
  | 'weak-passphrase'
  /** The records were restored but some files are still waiting to be moved in. */
  | 'files-pending';

export class BackupError extends Error {
  constructor(readonly reason: BackupErrorReason) {
    super(`Backup error: ${reason}`);
    this.name = 'BackupError';
  }
}

const headerAad = (header: Uint8Array) => `vaultlet.backup.v1:${bytesToHex(header)}`;

function buildHeader(params: KdfParams, salt: Uint8Array): Uint8Array {
  const kdf = utf8ToBytes(JSON.stringify(params));
  const length = new Uint8Array([(kdf.length >> 8) & 0xff, kdf.length & 0xff]);
  return concatBytes(MAGIC, new Uint8Array([FORMAT_VERSION]), length, kdf, salt);
}

function isKdfParams(value: unknown): value is KdfParams {
  if (!value || typeof value !== 'object') return false;
  const { algorithm, N, r, p } = value as Record<string, unknown>;
  return (
    algorithm === 'scrypt' &&
    typeof N === 'number' &&
    Number.isInteger(Math.log2(N)) &&
    N >= 2 ** 14 &&
    N <= 2 ** 20 &&
    r === 8 &&
    p === 1
  );
}

function parseHeader(bytes: Uint8Array) {
  if (bytes.length < MAGIC.length + 3 || MAGIC.some((byte, i) => bytes[i] !== byte)) {
    throw new BackupError('not-a-backup');
  }
  let offset = MAGIC.length;
  if (bytes[offset] !== FORMAT_VERSION) throw new BackupError('unsupported-version');
  offset += 1;
  const kdfLength = (bytes[offset]! << 8) | bytes[offset + 1]!;
  offset += 2;
  if (bytes.length < offset + kdfLength + SALT_LENGTH) throw new BackupError('not-a-backup');

  let params: unknown;
  try {
    params = JSON.parse(bytesToUtf8(bytes.subarray(offset, offset + kdfLength)));
  } catch {
    throw new BackupError('not-a-backup');
  }
  // Bounds stop a crafted file from demanding absurd memory / CPU.
  if (!isKdfParams(params)) throw new BackupError('unsupported-version');
  offset += kdfLength;

  const salt = bytes.subarray(offset, offset + SALT_LENGTH);
  offset += SALT_LENGTH;
  return { params, salt, header: bytes.subarray(0, offset), body: bytes.subarray(offset) };
}

/** Is this file one of ours? (Cheap check before asking for the passphrase.) */
export function looksLikeBackup(bytes: Uint8Array): boolean {
  try {
    parseHeader(bytes);
    return true;
  } catch {
    return false;
  }
}

export async function encryptBackup(
  payload: unknown,
  passphrase: string,
  params: KdfParams = BACKUP_KDF_PARAMS,
  /** The owner's names (people, card / ID holders): a passphrase built from them is weak. */
  names: readonly string[] = [],
): Promise<Uint8Array> {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) throw new Error('Passphrase too short.');
  // Backups sit in Drive or email, open to unlimited offline guessing.
  if (!isStrongBackupPassphrase(passphrase, MIN_PASSPHRASE_LENGTH, names)) {
    throw new BackupError('weak-passphrase');
  }
  const salt = randomBytes(SALT_LENGTH);
  const header = buildHeader(params, salt);
  const key = await deriveKey(passphrase, salt, params);
  const json = utf8ToBytes(JSON.stringify(payload));
  const compressed = gzipSync(json, { level: 6 });
  wipeBytes(json);
  try {
    return concatBytes(header, seal(key, compressed, headerAad(header)));
  } finally {
    wipeBytes(key);
    wipeBytes(compressed);
  }
}

/** Returns the parsed JSON payload; validation is the caller's job. */
export async function decryptBackup(bytes: Uint8Array, passphrase: string): Promise<unknown> {
  const { params, salt, header, body } = parseHeader(bytes);
  const key = await deriveKey(passphrase, salt, params);
  let compressed: Uint8Array;
  try {
    compressed = open(key, body, headerAad(header));
  } catch (error) {
    if (error instanceof DecryptionError) throw new BackupError('wrong-passphrase');
    throw error;
  } finally {
    wipeBytes(key);
  }
  try {
    return JSON.parse(bytesToUtf8(gunzipSync(compressed)));
  } catch {
    throw new BackupError('invalid-contents');
  } finally {
    wipeBytes(compressed);
  }
}
