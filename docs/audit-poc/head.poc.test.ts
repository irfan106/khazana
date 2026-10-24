/**
 * @jest-environment node
 *
 * Reproductions against the AUDITED commit (cbdc898). Real service code; only native
 * modules are faked (fs, sharing, SecureStore, local auth) and the DB is better-sqlite3.
 */
// @ts-nocheck — audit reproduction; targets cbdc898 and/or the working tree, run per docs/audit-poc/README.md
/* eslint-disable */
import fs from 'fs';
import path from 'path';

import { createTestDatabase } from '@/../jest/testDatabase';
import { bytesToUtf8, randomBytes, setSessionKey, clearSessionKey } from '@/services/crypto';
import { decryptBackup } from '@/services/backup/format';
import { createAccountRepository } from '@/services/repositories/accountRepository';
import { createCardRepository } from '@/services/repositories/cardRepository';
import { createDocumentRepository } from '@/services/repositories/documentRepository';
import { createLoginRepository } from '@/services/repositories/loginRepository';

const mockFs = require('./fakes');
const mockShared: { bytes: Uint8Array | null } = { bytes: null };
const mockDb: { current: unknown } = { current: null };
const mockAuth = { calls: 0 };

jest.mock('expo-file-system', () => require('./fakes').fs);
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async (uri: string) => {
    mockShared.bytes = require('./fakes').files.get(uri.replace('file://', ''));
  },
}));
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-local-authentication', () => ({
  authenticateAsync: async () => {
    mockAuth.calls += 1;
    return { success: false };
  },
  getEnrolledLevelAsync: async () => {
    mockAuth.calls += 1;
    return 3;
  },
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
}));
jest.mock('@/services/db/client', () => ({ getDatabase: () => mockDb.current }));

// eslint-disable-next-line import/first
import { exportBackup, restoreBackup, openBackup } from '@/services/backup';
// eslint-disable-next-line import/first
import { writeEncryptedFileAs, readEncryptedFile } from '@/services/storage/encryptedFileStore';

const ROOT = path.resolve(__dirname, '..', 'head');

function seedSecrets(db: ReturnType<typeof createTestDatabase>['db']) {
  createCardRepository(db).create({
    nickname: 'Regalia', issuer: 'HDFC Bank', network: 'visa', kind: 'credit',
    holderName: 'A KUMAR', pan: '4111111111111111', cvv: '123', pin: '4321',
    expMonth: 9, expYear: 2032, themeId: 'frost',
  });
  createAccountRepository(db).create({
    bank: 'HDFC Bank', accountType: 'savings', accountNumber: '50100012345678',
    netBankingId: 'akumar01', mpin: '864201', upiPin: '1357',
  });
  createLoginRepository(db).create({
    title: 'Bank', password: 'S3cret-Pa55word!', category: 'banking', notes: 'recovery: 9988',
  });
}

beforeEach(() => {
  mockFs.resetFs();
  mockShared.bytes = null;
  mockAuth.calls = 0;
  setSessionKey(randomBytes(32));
});
afterEach(() => clearSessionKey());

describe('VLT-02 @ cbdc898: export path has no step-up gate', () => {
  it('static: nothing on the export chain calls an auth API', () => {
    const chain = [
      'src/app/(app)/settings/backup.tsx',
      'src/hooks/useBackup.ts',
      'src/services/backup/index.ts',
      'src/services/backup/bundle.ts',
      'src/services/backup/format.ts',
    ].map((file) => fs.readFileSync(path.join(ROOT, file), 'utf8'));
    for (const source of chain) {
      expect(source).not.toMatch(/authenticateAsync|confirmEveryTime|confirmWithBiometrics|useConfirmIdentity|verify\w*Pin|stepUp/);
    }
  });

  it('dynamic: exportBackup → share sheet hands out every PIN and password, no prompt', async () => {
    const { db } = createTestDatabase();
    mockDb.current = db;
    seedSecrets(db);

    const attacker = 'aaaaaaaa'; // passphrase chosen by whoever holds the phone
    await exportBackup(attacker, 'share');
    expect(mockAuth.calls).toBe(0);
    expect(mockShared.bytes).not.toBeNull();

    const bundle = (await decryptBackup(mockShared.bytes!, attacker)) as Record<string, any>;
    expect(bundle.cards[0]).toMatchObject({ pan: '4111111111111111', cvv: '123', pin: '4321' });
    expect(bundle.accounts[0]).toMatchObject({ mpin: '864201', upiPin: '1357', netBankingId: 'akumar01' });
    expect(bundle.logins[0]).toMatchObject({ password: 'S3cret-Pa55word!', notes: 'recovery: 9988' });
  });
});

describe('VLT-08 @ cbdc898: replace-restore is not crash safe', () => {
  it('disk full on the 2nd blob after commit: old docs gone, new docs have no files, error claims nothing changed', async () => {
    // Build a backup with two documents from a "source" vault.
    const source = createTestDatabase();
    mockDb.current = source.db;
    const srcDocs = createDocumentRepository(source.db);
    for (const [i, title] of ['Passport', 'Aadhaar'].entries()) {
      const doc = srcDocs.create({ type: 'custom', title });
      const id = `0b5c7c1e-1111-4a2b-9c3d-12345678900${i}`;
      writeEncryptedFileAs(id, new Uint8Array([1, 2, 3, i]));
      srcDocs.files.add({ id, documentId: doc.id, role: 'front', mime: 'image/jpeg', size: 4 });
    }
    await exportBackup('correct horse battery', 'share');
    const backupBytes = mockShared.bytes!;

    // Target vault: its own document + blob.
    mockFs.resetFs();
    const target = createTestDatabase();
    mockDb.current = target.db;
    const docs = createDocumentRepository(target.db);
    const mine = docs.create({ type: 'custom', title: 'My only scan' });
    const myFile = '9f9f9f9f-2222-4a2b-9c3d-123456789abc';
    writeEncryptedFileAs(myFile, new Uint8Array([9, 9, 9]));
    docs.files.add({ id: myFile, documentId: mine.id, role: 'front', mime: 'image/jpeg', size: 3 });

    const bundle = await openBackup(backupBytes, 'correct horse battery');
    let n = 0;
    mockFs.faults.write = (p: string) => p.includes('/vault/') && ++n === 2; // 2nd blob write fails
    expect(() => restoreBackup(bundle, 'replace')).toThrow('disk full');

    // backup.tsx shows "Couldn't restore. Nothing was changed." on any throw — but:
    const titles = docs.list().map((d) => d.title);
    expect(titles).not.toContain('My only scan'); // old record deleted (committed)
    await expect(readEncryptedFile(myFile)).rejects.toThrow('ENOENT'); // old blob deleted
    const newFiles = docs.list().flatMap((d) => docs.files.list(d.id));
    const readable = await Promise.all(newFiles.map((f) => readEncryptedFile(f.id).then(() => true, () => false)));
    expect(readable.filter((ok) => !ok).length).toBeGreaterThan(0); // rows without blobs
  });
});
