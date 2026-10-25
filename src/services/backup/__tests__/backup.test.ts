/**
 * @jest-environment node
 */
import type { NewCardInput } from '@/interfaces';
import {
  applyBundle,
  collectBundle,
  liveFileIds,
  parseBundle,
  type BundleFile,
} from '@/services/backup/bundle';
import {
  BackupError,
  decryptBackup,
  encryptBackup,
  looksLikeBackup,
} from '@/services/backup/format';
import type { KdfParams } from '@/services/crypto';
import { createAccountRepository } from '@/services/repositories/accountRepository';
import {
  createBenefitRepository,
  createMilestoneRepository,
} from '@/services/repositories/benefitRepository';
import {
  createBundleRepository,
  createRenewalCheckRepository,
} from '@/services/repositories/bundleRepository';
import { createCardRepository } from '@/services/repositories/cardRepository';
import { createDocumentRepository } from '@/services/repositories/documentRepository';
import { createLoginRepository } from '@/services/repositories/loginRepository';
import { createProfileRepository } from '@/services/repositories/profileRepository';
import { createReminderRepository } from '@/services/repositories/reminderRepository';
import { createTagRepository } from '@/services/repositories/tagRepository';
import { createTidyRepository } from '@/services/repositories/tidyRepository';

import { createTestDatabase } from '../../../../jest/testDatabase';

// Cheapest params the format accepts, to keep tests fast.
const FAST: KdfParams = { algorithm: 'scrypt', N: 2 ** 14, r: 8, p: 1 };
const PASSPHRASE = 'correct horse battery';

const card: NewCardInput = {
  nickname: 'Regalia',
  issuer: 'HDFC Bank',
  network: 'visa',
  kind: 'credit',
  holderName: 'A KUMAR',
  pan: '4111111111111111',
  cvv: '123',
  expMonth: 9,
  expYear: 2032,
  creditLimit: 500_000_00,
  dueDay: 5,
  themeId: 'frost',
};

const FILE_ID = '0b5c7c1e-1111-4a2b-9c3d-123456789abc';
const STALE_ID = '9f9f9f9f-2222-4a2b-9c3d-123456789abc';

/**
 * In-memory stand-in for the encrypted file store, with the same staging rules:
 * staged blobs go live on settle only if the database names them; a sweep drops
 * live blobs it doesn't.
 */
function memoryIO(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  let staged: Map<string, string> | null = null;
  let sweep = false;
  const idOf = (key: string) => key.split(':')[0]!;
  return {
    store,
    get staged() {
      return staged;
    },
    /** Set to make staging fail on the nth file (1-based), like a full disk. */
    failOnStage: 0,
    read: async (id: string, variant: 'original' | 'thumb') => store.get(`${id}:${variant}`) ?? '',
    begin(withSweep: boolean) {
      staged = new Map();
      sweep = withSweep;
    },
    stage(file: BundleFile) {
      if (!staged) throw new Error('not staging');
      if (this.failOnStage > 0 && staged.size + 1 >= this.failOnStage) throw new Error('disk full');
      staged.set(`${file.id}:original`, file.data);
      if (file.thumb) staged.set(`${file.id}:thumb`, file.thumb);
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

function seed(db: ReturnType<typeof createTestDatabase>['db']) {
  const cards = createCardRepository(db);
  const documents = createDocumentRepository(db);
  const savedCard = cards.create(card);
  const passport = documents.create({
    type: 'passport',
    title: 'Passport',
    number: 'K1234567',
    expiresOn: '2029-12-31',
    fields: { nationality: 'Indian' },
  });
  documents.files.add({
    id: FILE_ID,
    documentId: passport.id,
    role: 'front',
    mime: 'image/jpeg',
    size: 4,
    hasThumbnail: true,
  });
  createReminderRepository(db).create({
    entityType: 'card',
    entityId: savedCard.id,
    kind: 'bill_due',
    leadDays: 3,
    fireAt: '2026-10-02T03:30:00.000Z',
  });
  const tag = createTagRepository(db).create('Travel');
  createTagRepository(db).attach(tag.id, 'document', passport.id);
  return { savedCard, passport };
}

describe('backup format', () => {
  it('round-trips a payload and recognises its own files', async () => {
    const payload = { hello: 'world', list: [1, 2, 3] };
    const bytes = await encryptBackup(payload, PASSPHRASE, FAST);
    expect(looksLikeBackup(bytes)).toBe(true);
    expect(Buffer.from(bytes).toString('latin1')).not.toContain('world');
    await expect(decryptBackup(bytes, PASSPHRASE)).resolves.toEqual(payload);
  });

  it('rejects a wrong passphrase, tampering and foreign files', async () => {
    const bytes = await encryptBackup({ a: 1 }, PASSPHRASE, FAST);
    await expect(decryptBackup(bytes, 'wrong passphrase')).rejects.toMatchObject({
      reason: 'wrong-passphrase',
    });

    const tampered = bytes.slice();
    tampered[tampered.length - 20]! ^= 0xff;
    await expect(decryptBackup(tampered, PASSPHRASE)).rejects.toBeInstanceOf(BackupError);

    // Editing the header (here: the salt) breaks authentication too.
    const header = bytes.slice();
    header[header.length - 60]! ^= 0x01;
    await expect(decryptBackup(header, PASSPHRASE)).rejects.toBeInstanceOf(BackupError);

    const foreign = new TextEncoder().encode('%PDF-1.7 not a backup');
    expect(looksLikeBackup(foreign)).toBe(false);
    await expect(decryptBackup(foreign, PASSPHRASE)).rejects.toMatchObject({
      reason: 'not-a-backup',
    });
  });

  it('refuses short passphrases and absurd KDF params', async () => {
    await expect(encryptBackup({}, 'short', FAST)).rejects.toThrow();
    for (const weak of ['password', '12345678', 'aaaaaaaa', 'qwertyui']) {
      await expect(encryptBackup({}, weak, FAST)).rejects.toMatchObject({
        reason: 'weak-passphrase',
      });
    }
    // A crafted header asking for an out-of-range cost is refused before any KDF runs.
    const bytes = await encryptBackup({}, PASSPHRASE, FAST);
    const crafted = Buffer.from(
      Buffer.from(bytes).toString('latin1').replace('"N":16384', '"N":99999'),
      'latin1',
    );
    await expect(decryptBackup(new Uint8Array(crafted), PASSPHRASE)).rejects.toMatchObject({
      reason: 'unsupported-version',
    });
  });
});

describe('backup bundle', () => {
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

  it('exports everything and restores it into an empty vault', async () => {
    const { savedCard, passport } = seed(source.db);
    const sourceIO = memoryIO({ [`${FILE_ID}:original`]: 'AAAA', [`${FILE_ID}:thumb`]: 'BBBB' });
    const bundle = await collectBundle(source.db, sourceIO);

    // Survives the encrypted file format too.
    const bytes = await encryptBackup(bundle, PASSPHRASE, FAST);
    const parsed = parseBundle(await decryptBackup(bytes, PASSPHRASE));
    expect(parsed).not.toBeNull();

    const targetIO = memoryIO();
    expect(applyBundle(target.db, parsed!, 'merge', targetIO)).toEqual({
      accounts: 0,
      logins: 0,
      cards: 1,
      documents: 1,
      files: 1,
    });

    expect(createCardRepository(target.db).getSecret(savedCard.id)).toEqual({
      pan: '4111111111111111',
      cvv: '123',
    });
    const restored = createDocumentRepository(target.db).get(passport.id);
    expect(restored).toMatchObject({ number: 'K1234567', fields: { nationality: 'Indian' } });
    expect(createDocumentRepository(target.db).files.list(passport.id)).toHaveLength(1);
    expect(targetIO.store.get(`${FILE_ID}:thumb`)).toBe('BBBB');

    const [reminder] = createReminderRepository(target.db).list();
    expect(reminder).toMatchObject({ entityId: savedCard.id, notificationId: null });
    expect(createTagRepository(target.db).tagsFor('document', passport.id)).toHaveLength(1);
  });

  it('merge keeps existing records and skips duplicates', async () => {
    seed(source.db);
    const bundle = await collectBundle(source.db, memoryIO({ [`${FILE_ID}:original`]: 'AAAA' }));
    const io = memoryIO();
    applyBundle(target.db, bundle, 'merge', io);
    createCardRepository(target.db).create({
      ...card,
      nickname: 'Local only',
      pan: '5500000000000004',
    });

    expect(applyBundle(target.db, bundle, 'merge', io)).toEqual({
      accounts: 0,
      logins: 0,
      cards: 0,
      documents: 0,
      files: 0,
    });
    expect(createCardRepository(target.db).list()).toHaveLength(2);
  });

  it('replace wipes the vault first', async () => {
    seed(source.db);
    const bundle = await collectBundle(source.db, memoryIO({ [`${FILE_ID}:original`]: 'AAAA' }));
    const io = memoryIO({ [`${STALE_ID}:original`]: 'old' });
    createCardRepository(target.db).create({
      ...card,
      nickname: 'Will vanish',
      pan: '5500000000000004',
    });

    applyBundle(target.db, bundle, 'replace', io);
    expect(
      createCardRepository(target.db)
        .list()
        .map((c) => c.nickname),
    ).toEqual(['Regalia']);
    expect(io.store.has(`${STALE_ID}:original`)).toBe(false);
    expect(io.store.get(`${FILE_ID}:original`)).toBe('AAAA');
  });

  it('leaves the old vault intact when writing a file fails mid-restore', async () => {
    seed(source.db);
    const bundle = await collectBundle(source.db, memoryIO({ [`${FILE_ID}:original`]: 'AAAA' }));
    const io = memoryIO({ [`${STALE_ID}:original`]: 'old' });
    createCardRepository(target.db).create({
      ...card,
      nickname: 'Still here',
      pan: '5500000000000004',
    });
    io.failOnStage = 1;

    expect(() => applyBundle(target.db, bundle, 'replace', io)).toThrow('disk full');
    expect(
      createCardRepository(target.db)
        .list()
        .map((c) => c.nickname),
    ).toEqual(['Still here']);
    expect(createDocumentRepository(target.db).list()).toHaveLength(0);
    expect(io.store.get(`${STALE_ID}:original`)).toBe('old');
    expect(io.staged).toBeNull();
  });

  it('reports pending files when moving them in fails after the commit', async () => {
    seed(source.db);
    const bundle = await collectBundle(source.db, memoryIO({ [`${FILE_ID}:original`]: 'AAAA' }));
    const io = memoryIO();
    const settle = io.settle.bind(io);
    io.settle = () => {
      throw new Error('killed');
    };

    expect(() => applyBundle(target.db, bundle, 'merge', io)).toThrow(
      expect.objectContaining({ reason: 'files-pending' }),
    );
    // The records are in, and the staged file is still there for the next unlock.
    expect(createDocumentRepository(target.db).list()).toHaveLength(1);
    settle(liveFileIds(target.db));
    expect(io.store.get(`${FILE_ID}:original`)).toBe('AAAA');
  });

  it('rejects malformed bundles', async () => {
    seed(source.db);
    const bundle = await collectBundle(source.db, memoryIO());
    expect(parseBundle({ ...bundle, schemaVersion: 99 })).toBeNull();
    expect(parseBundle({ ...bundle, cards: [{ ...bundle.cards[0], pan: 'abc' }] })).toBeNull();
    expect(parseBundle({ ...bundle, documents: [] })).toBeNull(); // orphan file
    expect(parseBundle('nope')).toBeNull();
  });
});

describe('backup bundle v2', () => {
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

  it('round-trips bank accounts, card PINs and the account link', async () => {
    const account = createAccountRepository(source.db).create({
      bank: 'SBI',
      accountType: 'savings',
      accountNumber: '30012345678',
      mpin: '1234',
    });
    const debit = createCardRepository(source.db).create({
      ...card,
      kind: 'debit',
      pin: '4321',
      accountId: account.id,
    });
    const bundle = await collectBundle(source.db, memoryIO());
    const parsed = parseBundle(JSON.parse(JSON.stringify(bundle)));
    expect(parsed).not.toBeNull();

    expect(applyBundle(target.db, parsed!, 'merge', memoryIO())).toMatchObject({
      accounts: 1,
      cards: 1,
    });
    expect(createAccountRepository(target.db).getPins(account.id).mpin).toBe('1234');
    expect(createCardRepository(target.db).getPin(debit.id)).toBe('4321');
    expect(createCardRepository(target.db).get(debit.id)?.accountId).toBe(account.id);
  });

  it('still reads v1 backups (no accounts, no card PIN)', async () => {
    seed(source.db);
    const bundle = await collectBundle(source.db, memoryIO({ [`${FILE_ID}:original`]: 'AAAA' }));
    const { accounts: _accounts, ...v1 } = bundle;
    const legacy = {
      ...v1,
      schemaVersion: 1,
      cards: v1.cards.map(({ pin: _pin, accountId: _accountId, ...rest }) => rest),
    };
    const parsed = parseBundle(legacy);
    expect(parsed?.accounts).toEqual([]);
    expect(parsed?.cards[0]).toMatchObject({ pin: null, accountId: null });
  });
});

describe('backup bundle v3', () => {
  it('round-trips logins with their passwords and notes', async () => {
    const source = createTestDatabase();
    const target = createTestDatabase();
    const login = createLoginRepository(source.db).create({
      title: 'Gmail',
      password: 'Correct-Horse-9-Battery',
      category: 'email',
      notes: 'codes',
    });
    const bundle = parseBundle(
      JSON.parse(JSON.stringify(await collectBundle(source.db, memoryIO()))),
    );
    expect(applyBundle(target.db, bundle!, 'merge', memoryIO())).toMatchObject({ logins: 1 });
    expect(createLoginRepository(target.db).getSecret(login.id)).toEqual({
      password: 'Correct-Horse-9-Battery',
      notes: 'codes',
    });
    source.close();
    target.close();
  });
});

describe('backup bundle v4', () => {
  it('round-trips perks and spend targets, dropping ones for missing cards', async () => {
    const source = createTestDatabase();
    const target = createTestDatabase();
    const saved = createCardRepository(source.db).create({ ...card, renewalMonth: 4 });
    createBenefitRepository(source.db).create({
      cardId: saved.id,
      category: 'travel',
      rewardRate: 3,
      description: '3x miles',
    });
    createMilestoneRepository(source.db).create({ cardId: saved.id, title: 'Fee', target: 100 });
    const bundle = parseBundle(
      JSON.parse(JSON.stringify(await collectBundle(source.db, memoryIO()))),
    );
    bundle!.benefits.push({ ...bundle!.benefits[0]!, id: 'orphan', cardId: 'gone' });

    applyBundle(target.db, bundle!, 'merge', memoryIO());
    expect(createCardRepository(target.db).get(saved.id)?.renewalMonth).toBe(4);
    expect(
      createBenefitRepository(target.db)
        .list()
        .map((b) => b.id),
    ).not.toContain('orphan');
    expect(createBenefitRepository(target.db).list()).toHaveLength(1);
    expect(createMilestoneRepository(target.db).list()).toHaveLength(1);
    source.close();
    target.close();
  });
});

describe('backup bundle v5', () => {
  it('round-trips document bundles and renewal checks, dropping missing documents', async () => {
    const source = createTestDatabase();
    const target = createTestDatabase();
    const docs = createDocumentRepository(source.db);
    const passport = docs.create({ type: 'passport', title: 'Passport', expiresOn: '2027-01-01' });
    const pan = docs.create({ type: 'pan', title: 'PAN' });
    const visa = createBundleRepository(source.db).create({
      name: 'Visa',
      presetId: 'visa',
      documentIds: [passport.id, pan.id],
    });
    createRenewalCheckRepository(source.db).set(passport.id, 'fee', true);

    const bundle = parseBundle(
      JSON.parse(JSON.stringify(await collectBundle(source.db, memoryIO()))),
    );
    bundle!.docBundleItems.push({ bundleId: visa.id, documentId: 'gone', position: 2 });
    applyBundle(target.db, bundle!, 'merge', memoryIO());

    expect(createBundleRepository(target.db).get(visa.id).documentIds).toEqual([
      passport.id,
      pan.id,
    ]);
    expect(createRenewalCheckRepository(target.db).list(passport.id)).toHaveLength(1);
    source.close();
    target.close();
  });
});

describe('backup bundle v6', () => {
  it('round-trips ignored tidy-up suggestions', async () => {
    const source = createTestDatabase();
    const target = createTestDatabase();
    createTidyRepository(source.db).ignore('no-scan:d1');
    const bundle = parseBundle(
      JSON.parse(JSON.stringify(await collectBundle(source.db, memoryIO()))),
    );
    applyBundle(target.db, bundle!, 'merge', memoryIO());
    expect([...createTidyRepository(target.db).ignored()]).toEqual(['no-scan:d1']);
    source.close();
    target.close();
  });
});

describe('backup bundle v7', () => {
  it('keeps owners, and gives items with an unknown owner to Me', async () => {
    const source = createTestDatabase();
    const target = createTestDatabase();
    const priya = createProfileRepository(source.db).create({ name: 'Priya', relation: 'spouse' });
    const saved = createCardRepository(source.db).create({ ...card, profileId: priya.id });
    const doc = createDocumentRepository(source.db).create({ type: 'pan', title: 'PAN' });

    const bundle = parseBundle(
      JSON.parse(JSON.stringify(await collectBundle(source.db, memoryIO()))),
    );
    bundle!.documents[0]!.profileId = 'someone-else';
    applyBundle(target.db, bundle!, 'merge', memoryIO());

    expect(
      createProfileRepository(target.db)
        .list()
        .map((person) => person.name),
    ).toEqual(['Me', 'Priya']);
    expect(createCardRepository(target.db).get(saved.id)?.profileId).toBe(priya.id);
    expect(createDocumentRepository(target.db).get(doc.id)?.profileId).toBe('me');
    source.close();
    target.close();
  });

  it('reads older backups as all belonging to Me', () => {
    const old = parseBundle({
      schemaVersion: 6,
      exportedAt: '2026-01-01T00:00:00.000Z',
      cards: [],
      documents: [],
      files: [],
      reminders: [],
      tags: [],
      entityTags: [],
    });
    expect(old?.profiles).toEqual([]);
  });
});

describe('backup passphrase is checked by the service (RR-03)', () => {
  it("refuses a passphrase built from the owner's names, accepts it for someone else", async () => {
    await expect(
      encryptBackup({ a: 1 }, 'Mohammed@Irfan', FAST, ['MOHAMMED IRFAN']),
    ).rejects.toMatchObject({ reason: 'weak-passphrase' });
    await expect(encryptBackup({ a: 1 }, 'Mohammed@Irfan', FAST)).resolves.toBeInstanceOf(
      Uint8Array,
    );
  });

  it('refuses repeated words', async () => {
    await expect(encryptBackup({ a: 1 }, 'vaultlet vaultlet vaultlet', FAST)).rejects.toMatchObject(
      { reason: 'weak-passphrase' },
    );
  });
});
