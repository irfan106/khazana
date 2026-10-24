/**
 * @jest-environment node
 *
 * Same scenarios against the WORKING TREE (uncommitted remediation). Real service code;
 * native modules faked.
 */
// @ts-nocheck — audit reproduction; targets cbdc898 and/or the working tree, run per docs/audit-poc/README.md
/* eslint-disable */
import { createTestDatabase } from '@/../jest/testDatabase';
import { bytesToHex, clearSessionKey, hexToBytes, open, randomBytes, setSessionKey, withSessionKey } from '@/services/crypto';
import { decryptBackup } from '@/services/backup/format';
import { createAccountRepository } from '@/services/repositories/accountRepository';
import { createCardRepository } from '@/services/repositories/cardRepository';
import { createDocumentRepository } from '@/services/repositories/documentRepository';
import { createLoginRepository } from '@/services/repositories/loginRepository';

const mockFs = require('./fakes');
const mockShared: { bytes: Uint8Array | null; calls: number } = { bytes: null, calls: 0 };
const mockDb: { current: unknown } = { current: null };
const mockAuth = { authenticate: 0, level: 3, succeed: true };
const mockStore = new Map<string, string>();
const mockFail: { key: string | null } = { key: null };
const mockHooks: { onDerive: ((n: number) => void) | null; calls: number } = { onDerive: null, calls: 0 };

jest.mock('expo-file-system', () => require('./fakes').fs);
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async (uri: string) => {
    mockShared.calls += 1;
    mockShared.bytes = require('./fakes').files.get(uri.replace('file://', ''));
  },
}));
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-local-authentication', () => ({
  authenticateAsync: async () => {
    mockAuth.authenticate += 1;
    return { success: mockAuth.succeed };
  },
  getEnrolledLevelAsync: async () => mockAuth.level,
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  canUseBiometricAuthentication: () => true,
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    if (mockFail.key === key) throw new Error('simulated process death');
    mockStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));
jest.mock('@/services/crypto/kdf', () => {
  const actual = jest.requireActual('@/services/crypto/kdf');
  return {
    ...actual,
    PIN_KDF_PARAMS: { algorithm: 'scrypt', N: 1024, r: 8, p: 1 },
    deriveKey: (...args: unknown[]) => {
      mockHooks.calls += 1;
      const promise = actual.deriveKey(...args);
      mockHooks.onDerive?.(mockHooks.calls);
      return promise;
    },
  };
});
jest.mock('@/services/db/client', () => ({ getDatabase: () => mockDb.current }));

/* eslint-disable import/first */
import { exportBackup, openBackup, restoreBackup, settleInterruptedRestore } from '@/services/backup';
import { readEncryptedFile, writeEncryptedFileAs } from '@/services/storage/encryptedFileStore';
import { consumeGrant, stepUpWithDevice, stepUpWithPin } from '@/services/auth/policy';
import * as vault from '@/services/auth/vault';
/* eslint-enable import/first */

const VAULT_PIN = '482915';

function seedSecrets(db: ReturnType<typeof createTestDatabase>['db']) {
  createCardRepository(db).create({
    nickname: 'Regalia', issuer: 'HDFC Bank', network: 'visa', kind: 'credit',
    holderName: 'A KUMAR', pan: '4111111111111111', cvv: '123', pin: '4321',
    expMonth: 9, expYear: 2032, themeId: 'frost',
  });
  createAccountRepository(db).create({
    bank: 'HDFC Bank', accountType: 'savings', accountNumber: '50100012345678', mpin: '864201',
  });
  createLoginRepository(db).create({ title: 'Bank', password: 'S3cret-Pa55word!', category: 'banking' });
}

beforeEach(async () => {
  mockFs.resetFs();
  mockShared.bytes = null;
  mockShared.calls = 0;
  mockAuth.authenticate = 0;
  mockAuth.level = 3;
  mockAuth.succeed = true;
  mockStore.clear();
  mockFail.key = null;
  mockHooks.onDerive = null;
  vault.lockVault();
  await vault.createVault(VAULT_PIN); // leaves the session unlocked with a real DEK
});
afterEach(() => clearSessionKey());

describe('VLT-02 @ working tree: export needs a live vault-PIN grant, enforced in the service', () => {
  const PASS = 'Correct-Horse-Battery-Staple-41';
  beforeEach(() => {
    const { db } = createTestDatabase();
    mockDb.current = db;
    seedSecrets(db);
  });

  it('no grant → refused before any data is read or shared', async () => {
    await expect(exportBackup(PASS, 'share', null)).rejects.toThrow(/Confirm it's you/);
    expect(mockShared.calls).toBe(0);
  });

  it('forged token, wrong-action grant, reused grant → refused', async () => {
    await expect(exportBackup(PASS, 'share', { action: 'export.backup', token: 'guess' })).rejects.toThrow();
    const reveal = await stepUpWithDevice('reveal', 'x');
    await expect(exportBackup(PASS, 'share', reveal)).rejects.toThrow();
    const pin = await stepUpWithPin('export.backup', VAULT_PIN);
    if (!pin.ok) throw new Error('pin step-up failed');
    await exportBackup(PASS, 'share', pin.grant);
    await expect(exportBackup(PASS, 'share', pin.grant)).rejects.toThrow(); // single use
    expect(mockShared.calls).toBe(1);
  });

  it('screen lock / biometrics cannot mint an export grant; wrong PIN cannot either', async () => {
    await expect(stepUpWithDevice('export.backup', 'x')).rejects.toThrow();
    expect(mockAuth.authenticate).toBe(0);
    const wrong = await stepUpWithPin('export.backup', '000001');
    expect(wrong.ok).toBe(false);
  });

  it('grant expires after its TTL', async () => {
    const pin = await stepUpWithPin('export.backup', VAULT_PIN);
    if (!pin.ok) throw new Error('pin step-up failed');
    const realNow = Date.now;
    Date.now = () => realNow() + 2 * 60_000 + 1;
    try {
      expect(() => consumeGrant(pin.grant, 'export.backup')).toThrow();
    } finally {
      Date.now = realNow;
    }
  });

  it('with the vault PIN, export still works and contains the secrets (expected)', async () => {
    const pin = await stepUpWithPin('export.backup', VAULT_PIN);
    if (!pin.ok) throw new Error('pin step-up failed');
    await exportBackup(PASS, 'share', pin.grant);
    const bundle = (await decryptBackup(mockShared.bytes!, PASS)) as Record<string, any>;
    expect(bundle.cards[0].pin).toBe('4321');
  });

  it('replace-restore needs a grant; merge does not', async () => {
    const pin = await stepUpWithPin('export.backup', VAULT_PIN);
    if (!pin.ok) throw new Error('pin step-up failed');
    await exportBackup(PASS, 'share', pin.grant);
    const bundle = await openBackup(mockShared.bytes!, PASS);
    expect(() => restoreBackup(bundle, 'replace', null)).toThrow(/Confirm it's you/);
    expect(() => restoreBackup(bundle, 'merge')).not.toThrow();
  });
});

describe('VLT-08 @ working tree: restore through the real encryptedFileStore', () => {
  async function scenario() {
    const source = createTestDatabase();
    mockDb.current = source.db;
    const srcDocs = createDocumentRepository(source.db);
    for (const [i, title] of ['Passport', 'Aadhaar', 'Licence'].entries()) {
      const doc = srcDocs.create({ type: 'custom', title });
      const id = `0b5c7c1e-1111-4a2b-9c3d-12345678900${i}`;
      writeEncryptedFileAs(id, new Uint8Array([1, 2, 3, i]));
      srcDocs.files.add({ id, documentId: doc.id, role: 'front', mime: 'image/jpeg', size: 4 });
    }
    const pin = await stepUpWithPin('export.backup', VAULT_PIN);
    if (!pin.ok) throw new Error('pin step-up failed');
    await exportBackup('Correct-Horse-Battery-Staple-41', 'share', pin.grant);
    const bundle = await openBackup(mockShared.bytes!, 'Correct-Horse-Battery-Staple-41');

    mockFs.resetFs();
    const target = createTestDatabase();
    mockDb.current = target.db;
    const docs = createDocumentRepository(target.db);
    const mine = docs.create({ type: 'custom', title: 'My only scan' });
    const myFile = '9f9f9f9f-2222-4a2b-9c3d-123456789abc';
    writeEncryptedFileAs(myFile, new Uint8Array([9, 9, 9]));
    docs.files.add({ id: myFile, documentId: mine.id, role: 'front', mime: 'image/jpeg', size: 3 });
    const replace = await stepUpWithPin('restore.replace', VAULT_PIN);
    if (!replace.ok) throw new Error('pin step-up failed');
    return { bundle, docs, myFile, grant: replace.grant };
  }

  const allReadable = async (docs: ReturnType<typeof createDocumentRepository>) => {
    const ids = docs.list().flatMap((d) => docs.files.list(d.id)).map((f) => f.id);
    const ok = await Promise.all(ids.map((id) => readEncryptedFile(id).then(() => true, () => false)));
    return ok.every(Boolean);
  };

  it('disk full while staging → rolled back, old vault intact and readable', async () => {
    const { bundle, docs, myFile, grant } = await scenario();
    let n = 0;
    mockFs.faults.write = (p: string) => p.includes('/vault-staging/') && ++n === 2;
    expect(() => restoreBackup(bundle, 'replace', grant)).toThrow('disk full');
    expect(docs.list().map((d) => d.title)).toEqual(['My only scan']);
    await expect(readEncryptedFile(myFile)).resolves.toEqual(new Uint8Array([9, 9, 9]));
    expect(mockFs.dirs.has('/doc/vault-staging')).toBe(false);
  });

  it('killed after commit (during move) → files-pending; next unlock settles to a consistent vault', async () => {
    const { bundle, docs, myFile, grant } = await scenario();
    let moves = 0;
    mockFs.faults.move = () => ++moves === 2;
    expect(() => restoreBackup(bundle, 'replace', grant)).toThrow(/files-pending/);
    mockFs.faults.move = null;
    settleInterruptedRestore(); // what openDatabaseOrLock runs on the next unlock
    expect(docs.list().map((d) => d.title).sort()).toEqual(['Aadhaar', 'Licence', 'Passport']);
    expect(await allReadable(docs)).toBe(true);
    await expect(readEncryptedFile(myFile)).rejects.toThrow(); // old blob swept, as intended
  });

  it('killed while staging (before commit) → next unlock keeps the old vault', async () => {
    const { bundle, docs, myFile, grant } = await scenario();
    let n = 0;
    // Simulate process death: the throw escapes, but pretend discard() never ran.
    mockFs.faults.write = (p: string) => p.includes('/vault-staging/') && ++n === 3;
    const dirsBefore = new Set(mockFs.dirs);
    try {
      restoreBackup(bundle, 'replace', grant);
    } catch {
      /* expected */
    }
    // Re-create a half-filled staging dir with the sweep marker, as a crash would leave it.
    mockFs.dirs.add('/doc/vault-staging');
    mockFs.files.set('/doc/vault-staging/sweep', new Uint8Array());
    mockFs.files.set('/doc/vault-staging/0b5c7c1e-1111-4a2b-9c3d-123456789000.bin', new Uint8Array([7]));
    void dirsBefore;
    settleInterruptedRestore();
    expect(docs.list().map((d) => d.title)).toEqual(['My only scan']);
    await expect(readEncryptedFile(myFile)).resolves.toEqual(new Uint8Array([9, 9, 9]));
  });
});

describe('VLT-03 @ working tree: changePin vs lock race and partial writes', () => {
  const NEXT = '700311';
  const unwrapNext = async () => {
    const rec = JSON.parse(mockStore.get('vaultlet.v2.pin')!);
    const { deriveKey } = jest.requireActual('@/services/crypto/kdf');
    const kek = await deriveKey(NEXT, hexToBytes(rec.salt), rec.kdf);
    return bytesToHex(open(kek, hexToBytes(rec.wrapped), 'vaultlet.dek.v1'));
  };

  it('lock during the new-PIN KDF no longer zeroes the wrapped key', async () => {
    const realDek = withSessionKey(bytesToHex);
    mockHooks.calls = 0;
    mockHooks.onDerive = (call) => {
      if (call === 2) vault.lockVault();
    };
    await vault.changePin(VAULT_PIN, NEXT);
    expect(await unwrapNext()).toBe(realDek);
  });

  it('a failed write leaves the old PIN working (single-item record)', async () => {
    const original = mockStore.get('vaultlet.v2.pin');
    mockFail.key = 'vaultlet.v2.pin';
    await expect(vault.changePin(VAULT_PIN, NEXT)).rejects.toThrow('simulated process death');
    mockFail.key = null;
    expect(mockStore.get('vaultlet.v2.pin')).toBe(original);
    vault.lockVault();
    expect((await vault.unlockWithPin(VAULT_PIN)).ok).toBe(true);
  });
});
