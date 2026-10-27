/**
 * @jest-environment node
 */
import {
  applyStreamedBundle,
  collectManifest,
  type BundleManifest,
  parseManifest,
} from '@/services/backup/bundle';
import { BackupError, decryptBackup, looksLikeBackup } from '@/services/backup/format';
import {
  CHUNK_BYTES,
  LIMITS,
  type ByteSource,
  createBackupWriter,
  openStreamedBackup,
  resumeBackup,
} from '@/services/backup/stream';
import { concatBytes, type KdfParams, wipeBytes } from '@/services/crypto';
import { createCardRepository } from '@/services/repositories/cardRepository';
import { createDocumentRepository } from '@/services/repositories/documentRepository';

import { createTestDatabase } from '../../../../jest/testDatabase';

const FAST: KdfParams = { algorithm: 'scrypt', N: 2 ** 14, r: 8, p: 1 };
const PASSPHRASE = 'mango kettle orbit fern';

const PHOTO_ID = '0b5c7c1e-1111-4a2b-9c3d-123456789abc';
const PDF_ID = '1c6d8d2f-3333-4a2b-9c3d-123456789abc';

const bytesOf = (length: number, seed: number) =>
  Uint8Array.from({ length }, (_, index) => (index * 31 + seed) & 0xff);

/** A photo with a thumbnail, and a PDF bigger than two chunks. */
const CONTENT: Record<string, Uint8Array> = {
  [`${PHOTO_ID}:original`]: bytesOf(5000, 1),
  [`${PHOTO_ID}:thumb`]: bytesOf(300, 2),
  [`${PDF_ID}:original`]: bytesOf(CHUNK_BYTES * 2 + 123, 3),
};

function seed(db: ReturnType<typeof createTestDatabase>['db']) {
  createCardRepository(db).create({
    nickname: 'Regalia',
    issuer: 'HDFC Bank',
    network: 'visa',
    kind: 'credit',
    holderName: 'A KUMAR',
    pan: '4111111111111111',
    cvv: '123',
    expMonth: 9,
    expYear: 2032,
    themeId: 'frost',
  });
  const documents = createDocumentRepository(db);
  const passport = documents.create({ type: 'passport', title: 'Passport', number: 'K1234567' });
  documents.files.add({
    id: PHOTO_ID,
    documentId: passport.id,
    role: 'front',
    mime: 'image/jpeg',
    size: 5000,
    hasThumbnail: true,
  });
  documents.files.add({
    id: PDF_ID,
    documentId: passport.id,
    role: 'pdf',
    mime: 'application/pdf',
    size: CHUNK_BYTES * 2 + 123,
    hasThumbnail: false,
  });
  return passport;
}

/** Writes a streamed backup of `manifest` with CONTENT, the way export does. */
async function writeBackup(manifest: BundleManifest): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const writer = await createBackupWriter(
    { write: (bytes) => parts.push(bytes) },
    PASSPHRASE,
    FAST,
  );
  try {
    writer.manifest(manifest);
    for (const file of manifest.files) {
      writer.part(CONTENT[`${file.id}:original`]!, 'original');
      if (file.hasThumbnail) writer.part(CONTENT[`${file.id}:thumb`]!, 'thumb');
    }
    writer.finish(manifest.files.length);
  } finally {
    writer.dispose();
  }
  return concatBytes(...parts);
}

function sourceOf(bytes: Uint8Array): ByteSource {
  let offset = 0;
  return {
    read(length) {
      const chunk = bytes.slice(offset, offset + length);
      offset += chunk.length;
      return chunk;
    },
  };
}

/** Byte ranges of the frames after the header: [start, end) of each. */
function frames(bytes: Uint8Array, headerLength: number): [number, number][] {
  const out: [number, number][] = [];
  let offset = headerLength;
  while (offset < bytes.length) {
    const length = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0);
    out.push([offset, offset + 4 + length]);
    offset += 4 + length;
  }
  return out;
}

const headerLength = (bytes: Uint8Array) => 4 + 1 + 2 + ((bytes[5]! << 8) | bytes[6]!) + 16;

/** In-memory file store with the same staging rules as the real one. */
function memoryIO(initial: Record<string, Uint8Array> = {}) {
  const store = new Map(Object.entries(initial));
  let staged: Map<string, Uint8Array> | null = null;
  let sweep = false;
  const idOf = (key: string) => key.split(':')[0]!;
  return {
    store,
    get staged() {
      return staged;
    },
    begin(withSweep: boolean) {
      staged = new Map();
      sweep = withSweep;
    },
    stageBytes(id: string, data: Uint8Array, thumb: Uint8Array | null) {
      if (!staged) throw new Error('not staging');
      // Copies: the restore wipes its buffers after staging.
      staged.set(`${id}:original`, data.slice());
      if (thumb) staged.set(`${id}:thumb`, thumb.slice());
    },
    discard() {
      staged = null;
    },
    settle(liveIds: ReadonlySet<string>) {
      if (!staged) return;
      for (const [key, value] of staged) if (liveIds.has(idOf(key))) store.set(key, value);
      if (sweep)
        for (const key of [...store.keys()]) if (!liveIds.has(idOf(key))) store.delete(key);
      staged = null;
    },
  };
}

async function openAndResume(bytes: Uint8Array) {
  const { manifest, key } = await openStreamedBackup(sourceOf(bytes), PASSPHRASE);
  return { manifest: parseManifest(manifest)!, files: resumeBackup(sourceOf(bytes), key), key };
}

describe('streamed backup (v2)', () => {
  let source: ReturnType<typeof createTestDatabase>;
  let target: ReturnType<typeof createTestDatabase>;
  beforeEach(() => {
    source = createTestDatabase();
    target = createTestDatabase();
  });
  afterEach(() => {
    source.close();
    target.close();
  });

  it('round-trips the vault, with files split into chunks', async () => {
    const passport = seed(source.db);
    const bytes = await writeBackup(collectManifest(source.db));
    expect(looksLikeBackup(bytes)).toBe(true);
    // manifest + photo (1) + thumb (1) + PDF (3 chunks) + end
    expect(frames(bytes, headerLength(bytes))).toHaveLength(7);

    const { manifest, files } = await openAndResume(bytes);
    const io = memoryIO();
    const progress: number[] = [];
    const added = await applyStreamedBundle(target.db, manifest, 'merge', io, files, (done) =>
      progress.push(done),
    );
    expect(added).toEqual({ accounts: 0, logins: 0, cards: 1, documents: 1, files: 2 });
    expect(progress).toEqual([1, 2]);
    for (const [key, value] of Object.entries(CONTENT)) expect(io.store.get(key)).toEqual(value);
    expect(createDocumentRepository(target.db).files.list(passport.id)).toHaveLength(2);
    expect(createCardRepository(target.db).list()[0]!.nickname).toBe('Regalia');
  });

  it('merge reads past files it already has', async () => {
    seed(source.db);
    const bytes = await writeBackup(collectManifest(source.db));
    const io = memoryIO();
    let opened = await openAndResume(bytes);
    await applyStreamedBundle(target.db, opened.manifest, 'merge', io, opened.files);
    opened = await openAndResume(bytes);
    expect(
      await applyStreamedBundle(target.db, opened.manifest, 'merge', io, opened.files),
    ).toEqual({ accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 });
  });

  it('a wrong passphrase is reported as such', async () => {
    seed(source.db);
    const bytes = await writeBackup(collectManifest(source.db));
    await expect(openStreamedBackup(sourceOf(bytes), 'wrong passphrase')).rejects.toMatchObject({
      reason: 'wrong-passphrase',
    });
  });

  it.each([
    [
      'cut off before the end frame',
      (bytes: Uint8Array, f: [number, number][]) => bytes.slice(0, f[f.length - 1]![0]),
    ],
    [
      'cut off inside a chunk',
      (bytes: Uint8Array, f: [number, number][]) => bytes.slice(0, f[3]![0] + 20),
    ],
    [
      'a chunk dropped',
      (bytes: Uint8Array, f: [number, number][]) =>
        concatBytes(bytes.slice(0, f[3]![0]), bytes.slice(f[3]![1])),
    ],
    [
      'two chunks swapped',
      (bytes: Uint8Array, f: [number, number][]) =>
        concatBytes(
          bytes.slice(0, f[3]![0]),
          bytes.slice(f[4]![0], f[4]![1]),
          bytes.slice(f[3]![0], f[3]![1]),
          bytes.slice(f[4]![1]),
        ),
    ],
    [
      'a byte flipped in a file',
      (bytes: Uint8Array, f: [number, number][]) => {
        const copy = bytes.slice();
        copy[f[2]![0] + 40]! ^= 1;
        return copy;
      },
    ],
    ['bytes added after the end', (bytes: Uint8Array) => concatBytes(bytes, new Uint8Array([0]))],
  ])('%s: refused, and the vault is left as it was', async (_name, tamper) => {
    seed(source.db);
    const good = await writeBackup(collectManifest(source.db));
    const bad = tamper(good, frames(good, headerLength(good)));

    // Something already in the target vault, which a failed replace must not touch.
    createCardRepository(target.db).create({
      nickname: 'Mine',
      issuer: 'SBI',
      network: 'visa',
      kind: 'debit',
      holderName: 'ME',
      pan: '4012888888881881',
      expMonth: 1,
      expYear: 2030,
      themeId: 'frost',
    });
    const io = memoryIO({ 'aaaaaaaa-0000-4000-8000-000000000000:original': bytesOf(4, 9) });
    const { manifest, files } = await openAndResume(bad);

    await expect(
      applyStreamedBundle(target.db, manifest, 'replace', io, files),
    ).rejects.toBeInstanceOf(BackupError);
    expect(
      createCardRepository(target.db)
        .list()
        .map((c) => c.nickname),
    ).toEqual(['Mine']);
    expect(io.staged).toBeNull();
    expect([...io.store.keys()]).toEqual(['aaaaaaaa-0000-4000-8000-000000000000:original']);
  });

  it('frames from another backup are refused', async () => {
    seed(source.db);
    const manifest = collectManifest(source.db);
    const one = await writeBackup(manifest);
    const two = await writeBackup(manifest); // same content, different salt and key
    const f1 = frames(one, headerLength(one));
    const f2 = frames(two, headerLength(two));
    const spliced = concatBytes(one.slice(0, f1[2]![0]), two.slice(f2[2]![0]));
    const opened = await openAndResume(spliced);
    await expect(
      applyStreamedBundle(target.db, opened.manifest, 'merge', memoryIO(), opened.files),
    ).rejects.toMatchObject({ reason: 'invalid-contents' });
  });

  it('is not read by the single-buffer (v1) reader', async () => {
    seed(source.db);
    const bytes = await writeBackup(collectManifest(source.db));
    await expect(decryptBackup(bytes, PASSPHRASE)).rejects.toMatchObject({
      reason: 'unsupported-version',
    });
  });

  it('the restore wipes each file buffer once it is staged', async () => {
    seed(source.db);
    const bytes = await writeBackup(collectManifest(source.db));
    const { manifest, key } = await openStreamedBackup(sourceOf(bytes), PASSPHRASE);
    const real = resumeBackup(sourceOf(bytes), key);
    const handedOut: Uint8Array[] = [];
    const files = {
      ...real,
      next: (file: Parameters<typeof real.next>[0]) => {
        const read = real.next(file);
        handedOut.push(read.data);
        return read;
      },
    };
    await applyStreamedBundle(target.db, parseManifest(manifest)!, 'merge', memoryIO(), files);
    expect(handedOut.length).toBe(2);
    for (const buffer of handedOut) expect(buffer.every((byte) => byte === 0)).toBe(true);
    wipeBytes(key);
  });
});

describe('streamed backup size limits', () => {
  const defaults = { ...LIMITS };
  let source: ReturnType<typeof createTestDatabase>;
  let target: ReturnType<typeof createTestDatabase>;
  beforeEach(() => {
    source = createTestDatabase();
    target = createTestDatabase();
  });
  afterEach(() => {
    Object.assign(LIMITS, defaults);
    source.close();
    target.close();
  });

  it('export refuses a file bigger than a restore would accept', async () => {
    const writer = await createBackupWriter({ write: () => {} }, PASSPHRASE, FAST);
    try {
      LIMITS.thumb = 100;
      expect(() => writer.part(bytesOf(101, 1), 'thumb')).toThrow(/too large/);
      expect(() => writer.part(bytesOf(100, 1), 'thumb')).not.toThrow();
    } finally {
      writer.dispose();
    }
  });

  it('restore stops a file that grows past the limit, before holding it all', async () => {
    seed(source.db);
    const bytes = await writeBackup(collectManifest(source.db));
    LIMITS.original = CHUNK_BYTES; // the PDF is over two chunks
    const { manifest, files } = await openAndResume(bytes);
    await expect(
      applyStreamedBundle(target.db, manifest, 'merge', memoryIO(), files),
    ).rejects.toMatchObject({ reason: 'invalid-contents' });
    expect(createCardRepository(target.db).list()).toHaveLength(0);
  });

  it('a manifest that inflates past the limit is refused (decompression bomb)', async () => {
    seed(source.db);
    // Highly compressible padding: a few KB compressed, far more inflated.
    const manifest = { ...collectManifest(source.db), padding: 'a'.repeat(4 * 1024 * 1024) };
    const bytes = await writeBackup(manifest as BundleManifest);
    LIMITS.manifest = 1024 * 1024;
    await expect(openStreamedBackup(sourceOf(bytes), PASSPHRASE)).rejects.toMatchObject({
      reason: 'invalid-contents',
    });
  });
});
