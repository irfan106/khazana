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

/**
 * `.vaultlet` backup file (PLAN §5.4):
 *
 *   magic "VLT1" | version:1 | kdfLength:2 (BE) | kdf JSON | salt:16 | body
 *
 * Version 1 (read only): body = one sealed box, AES-256-GCM( gzip( JSON bundle ) ),
 * see crypto/aes.ts. Version 2 (what export writes): body = a stream of sealed frames,
 * see stream.ts.
 *
 * The whole header is bound as associated data, so editing the KDF params or salt
 * makes decryption fail instead of silently weakening the file.
 */
const MAGIC = utf8ToBytes('VLT1');
const FORMAT_VERSION = 1;
export const STREAM_FORMAT_VERSION = 2;
const SALT_LENGTH = 16;
/** Longest possible header: magic, version, length, the KDF JSON (bounded) and salt. */
export const MAX_HEADER_LENGTH = MAGIC.length + 3 + 0xffff + SALT_LENGTH;
export const MIN_PASSPHRASE_LENGTH = 8;

export type BackupErrorReason =
  | 'not-a-backup'
  | 'unsupported-version'
  | 'wrong-passphrase'
  | 'invalid-contents'
  /** The records were restored but some files are still waiting to be moved in. */
  | 'files-pending'
  /** The opened backup was closed (the vault locked): open it again. */
  | 'closed';

export class BackupError extends Error {
  constructor(readonly reason: BackupErrorReason) {
    super(`Backup error: ${reason}`);
    this.name = 'BackupError';
  }
}

const headerAad = (header: Uint8Array) => `vaultlet.backup.v1:${bytesToHex(header)}`;

export function buildHeader(
  params: KdfParams,
  salt: Uint8Array,
  version: number = FORMAT_VERSION,
): Uint8Array {
  const kdf = utf8ToBytes(JSON.stringify(params));
  const length = new Uint8Array([(kdf.length >> 8) & 0xff, kdf.length & 0xff]);
  return concatBytes(MAGIC, new Uint8Array([version]), length, kdf, salt);
}

export const newSalt = () => randomBytes(SALT_LENGTH);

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

/**
 * Reads the header at the start of `bytes` (the whole file, or just its first
 * MAX_HEADER_LENGTH bytes). Throws BackupError for anything that isn't one of ours.
 */
export function parseHeader(bytes: Uint8Array) {
  if (bytes.length < MAGIC.length + 3 || MAGIC.some((byte, i) => bytes[i] !== byte)) {
    throw new BackupError('not-a-backup');
  }
  let offset = MAGIC.length;
  const version = bytes[offset]!;
  if (version !== FORMAT_VERSION && version !== STREAM_FORMAT_VERSION) {
    throw new BackupError('unsupported-version');
  }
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
  return {
    version,
    params,
    salt,
    header: bytes.subarray(0, offset),
    body: bytes.subarray(offset),
  };
}

export const backupKey = (passphrase: string, salt: Uint8Array, params: KdfParams) =>
  deriveKey(passphrase, salt, params);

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
): Promise<Uint8Array> {
  // Strength is only advised (the meter on the backup screen), not enforced.
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) throw new Error('Passphrase too short.');
  const salt = newSalt();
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
  const { version, params, salt, header, body } = parseHeader(bytes);
  // Streamed backups are read frame by frame (stream.ts), never as one buffer.
  if (version !== FORMAT_VERSION) throw new BackupError('unsupported-version');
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
