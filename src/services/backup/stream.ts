import { Gunzip, gzipSync } from 'fflate';

import {
  bytesToHex,
  bytesToUtf8,
  concatBytes,
  DecryptionError,
  type KdfParams,
  open,
  seal,
  utf8ToBytes,
  wipeBytes,
} from '../crypto';
import type { BundleFileMeta, BundleManifest, StreamedFiles } from './bundle';
import {
  BackupError,
  backupKey,
  buildHeader,
  MIN_PASSPHRASE_LENGTH,
  newSalt,
  parseHeader,
  STREAM_FORMAT_VERSION,
} from './format';

/**
 * Streamed `.vaultlet` backup (format version 2): written and read one frame at a time,
 * so a backup never has to fit in memory.
 *
 *   header (format.ts, version 2) | frame | frame | …
 *   frame = length:4 (BE) | sealed box (crypto/aes) of  kind:1 | payload
 *
 * Frame n is sealed with associated data `vaultlet.backup.v2:<header hex>:<n>`, so
 * frames can't be dropped, reordered, or moved between backups, and editing the header
 * breaks every frame. Kinds, in order:
 *   manifest  gzip(JSON) of the records, with file metadata only (bundle.ts)
 *   chunk     up to CHUNK_BYTES of a file; `last` ends that file (an empty file is one
 *             empty `last`). Each file in manifest order: the original, then its
 *             thumbnail when it has one.
 *   end       JSON { files }: without it, the backup was cut short.
 */
export const CHUNK_BYTES = 1024 * 1024;

const KIND = { manifest: 1, chunk: 2, last: 3, end: 4 } as const;
/** kind byte + sealed-box version, IV and tag (crypto/aes.ts). */
const FRAME_OVERHEAD = 1 + 1 + 12 + 16;
const MAX_CHUNK_FRAME = CHUNK_BYTES + FRAME_OVERHEAD;
const MAX_MANIFEST_FRAME = 64 * 1024 * 1024;
const MAX_END_FRAME = 1024;

/**
 * Size limits on what one frame sequence may add up to. A backup can only be crafted
 * by someone holding its passphrase, but a restore still must not run out of memory on
 * one: the reader refuses anything bigger, and the writer refuses to produce it.
 */
export const LIMITS = {
  /** The manifest JSON once decompressed (records only; thousands of items fit). */
  manifest: 32 * 1024 * 1024,
  /** One stored file (PDFs are capped at 25 MB on import; photos are re-encoded). */
  original: 64 * 1024 * 1024,
  /** One thumbnail (720 px JPEG). */
  thumb: 8 * 1024 * 1024,
};

export type PartKind = 'original' | 'thumb';

/** gunzip that stops (invalid-contents) as soon as the output passes `limit`. */
function gunzipCapped(data: Uint8Array, limit: number): Uint8Array {
  const parts: Uint8Array[] = [];
  let size = 0;
  const gunzip = new Gunzip((chunk) => {
    size += chunk.length;
    if (size > limit) throw new BackupError('invalid-contents');
    parts.push(chunk);
  });
  try {
    gunzip.push(data, true);
    return concatBytes(...parts);
  } finally {
    parts.forEach(wipeBytes);
  }
}

export interface ByteSink {
  write(bytes: Uint8Array): void;
}

/** Sequential reads; returns fewer bytes than asked only at the end of the file. */
export interface ByteSource {
  read(length: number): Uint8Array;
}

const aadPrefix = (header: Uint8Array) => `vaultlet.backup.v2:${bytesToHex(header)}:`;

export interface BackupWriter {
  manifest(manifest: BundleManifest): void;
  /** One file's plaintext (an original or a thumbnail), in chunks. */
  part(bytes: Uint8Array, kind: PartKind): void;
  finish(files: number): void;
  /** Wipes the key. Always call it, also after a failure. */
  dispose(): void;
}

export async function createBackupWriter(
  sink: ByteSink,
  passphrase: string,
  params: KdfParams,
): Promise<BackupWriter> {
  // Strength is only advised (the meter on the backup screen), not enforced.
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) throw new Error('Passphrase too short.');
  const salt = newSalt();
  const header = buildHeader(params, salt, STREAM_FORMAT_VERSION);
  const key = await backupKey(passphrase, salt, params);
  const prefix = aadPrefix(header);
  let index = 0;
  sink.write(header);

  const frame = (kind: number, payload: Uint8Array) => {
    const plain = concatBytes(new Uint8Array([kind]), payload);
    const sealed = seal(key, plain, `${prefix}${index++}`);
    wipeBytes(plain);
    const length = new Uint8Array(4);
    new DataView(length.buffer).setUint32(0, sealed.length);
    sink.write(concatBytes(length, sealed));
  };

  return {
    manifest(manifest) {
      const json = utf8ToBytes(JSON.stringify(manifest));
      if (json.length > LIMITS.manifest) {
        wipeBytes(json);
        throw new Error('Too many records for one backup.');
      }
      const zipped = gzipSync(json, { level: 6 });
      wipeBytes(json);
      frame(KIND.manifest, zipped);
      wipeBytes(zipped);
    },
    part(bytes, kind) {
      // A file the reader would refuse must fail the export, not the restore.
      if (bytes.length > LIMITS[kind]) throw new Error(`A ${kind} file is too large to back up.`);
      if (bytes.length === 0) {
        frame(KIND.last, bytes);
        return;
      }
      for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
        const end = Math.min(start + CHUNK_BYTES, bytes.length);
        frame(end === bytes.length ? KIND.last : KIND.chunk, bytes.subarray(start, end));
      }
    },
    finish(files) {
      frame(KIND.end, utf8ToBytes(JSON.stringify({ files })));
    },
    dispose() {
      wipeBytes(key);
    },
  };
}

function readExactly(source: ByteSource, length: number): Uint8Array {
  const bytes = source.read(length);
  // Short: the file was cut off.
  if (bytes.length !== length) throw new BackupError('invalid-contents');
  return bytes;
}

/** Reads the header off the front of `source`. */
function readHeader(source: ByteSource) {
  const fixed = readExactly(source, 7); // magic, version, KDF length
  const kdfLength = (fixed[5]! << 8) | fixed[6]!;
  const rest = readExactly(source, kdfLength + 16);
  const parsed = parseHeader(concatBytes(fixed, rest));
  if (parsed.version !== STREAM_FORMAT_VERSION) throw new BackupError('unsupported-version');
  return parsed;
}

function frameReader(source: ByteSource, key: Uint8Array, header: Uint8Array) {
  const prefix = aadPrefix(header);
  let index = 0;
  let files = 0;

  const next = (maxLength: number) => {
    const prefixBytes = readExactly(source, 4);
    const length = new DataView(prefixBytes.buffer, prefixBytes.byteOffset, 4).getUint32(0);
    if (length < FRAME_OVERHEAD || length > maxLength) throw new BackupError('invalid-contents');
    const sealed = readExactly(source, length);
    let plain: Uint8Array;
    try {
      plain = open(key, sealed, `${prefix}${index}`);
    } catch (error) {
      if (!(error instanceof DecryptionError)) throw error;
      // The first frame is where a wrong passphrase shows; later ones were tampered with.
      throw new BackupError(index === 0 ? 'wrong-passphrase' : 'invalid-contents');
    }
    index += 1;
    return { kind: plain[0], plain };
  };

  const readPart = (which: PartKind): Uint8Array => {
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { kind, plain } = next(MAX_CHUNK_FRAME);
      size += plain.length - 1;
      if ((kind !== KIND.chunk && kind !== KIND.last) || size > LIMITS[which]) {
        wipeBytes(plain);
        chunks.forEach(wipeBytes);
        throw new BackupError('invalid-contents');
      }
      chunks.push(plain);
      if (kind === KIND.last) break;
    }
    const part = concatBytes(...chunks.map((chunk) => chunk.subarray(1)));
    chunks.forEach(wipeBytes);
    return part;
  };

  return {
    manifest(): unknown {
      const { kind, plain } = next(MAX_MANIFEST_FRAME);
      try {
        if (kind !== KIND.manifest) throw new BackupError('invalid-contents');
        let json: Uint8Array | null = null;
        try {
          json = gunzipCapped(plain.subarray(1), LIMITS.manifest);
          return JSON.parse(bytesToUtf8(json));
        } catch {
          throw new BackupError('invalid-contents');
        } finally {
          if (json) wipeBytes(json);
        }
      } finally {
        wipeBytes(plain);
      }
    },
    files: {
      next(file: BundleFileMeta) {
        const data = readPart('original');
        const thumb = file.hasThumbnail ? readPart('thumb') : null;
        files += 1;
        return { data, thumb };
      },
      skip(file: BundleFileMeta) {
        wipeBytes(readPart('original'));
        if (file.hasThumbnail) wipeBytes(readPart('thumb'));
        files += 1;
      },
      finish() {
        const { kind, plain } = next(MAX_END_FRAME);
        let count: unknown = null;
        try {
          count = kind === KIND.end ? JSON.parse(bytesToUtf8(plain.subarray(1))).files : null;
        } catch {
          count = null;
        }
        if (count !== files || source.read(1).length !== 0) {
          throw new BackupError('invalid-contents');
        }
      },
    } satisfies StreamedFiles,
  };
}

/**
 * Checks the passphrase and reads the manifest (unvalidated: see `parseManifest`).
 * Returns the backup key so the files can be read later (`resumeBackup`); the caller
 * wipes it when done.
 */
export async function openStreamedBackup(
  source: ByteSource,
  passphrase: string,
): Promise<{ manifest: unknown; key: Uint8Array }> {
  const { header, params, salt } = readHeader(source);
  const key = await backupKey(passphrase, salt, params);
  try {
    return { manifest: frameReader(source, key, header).manifest(), key };
  } catch (error) {
    wipeBytes(key);
    throw error;
  }
}

/** Reads past the header and manifest again, ready to stream the files. */
export function resumeBackup(source: ByteSource, key: Uint8Array): StreamedFiles {
  const { header } = readHeader(source);
  const reader = frameReader(source, key, header);
  reader.manifest();
  return reader.files;
}
