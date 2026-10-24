import { File, Paths } from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { createMMKV } from 'react-native-mmkv';
import QuickCrypto from 'react-native-quick-crypto';

import {
  deleteHardwareKey,
  hardwareKeyAvailable,
  hardwareKeyInfo,
  hardwareMac,
} from '../../modules/hardware-key';
import { hardwareKek, newHardwareKek } from './auth/pinHardware';
import { describePinProtection } from './auth/vault';
import {
  bytesToBase64,
  bytesToHex,
  bytesToUtf8,
  deriveKey,
  open,
  PIN_KDF_PARAMS,
  randomBytes,
  seal,
  utf8ToBytes,
} from './crypto';

export interface DiagnosticResult {
  name: string;
  ok: boolean;
  detail: string;
}

async function check(name: string, run: () => Promise<string> | string): Promise<DiagnosticResult> {
  try {
    return { name, ok: true, detail: await run() };
  } catch (error) {
    return { name, ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

/** Verifies every native module is linked into the dev build. Dev-only. */
export function runNativeDiagnostics(): Promise<DiagnosticResult[]> {
  return Promise.all([
    check('SQLCipher', async () => {
      const db = await SQLite.openDatabaseAsync(':memory:');
      await db.execAsync("PRAGMA key = 'diagnostics'");
      const row = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
      await db.closeAsync();
      if (!row?.cipher_version) throw new Error('cipher_version empty — SQLCipher not linked');
      return `v${row.cipher_version}`;
    }),
    check('Quick Crypto', () => `${QuickCrypto.randomBytes(16).length} random bytes`),
    check('Secure Store', async () => {
      if (!(await SecureStore.isAvailableAsync())) throw new Error('unavailable');
      return 'available';
    }),
    check('Biometrics', async () => {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      return `hardware: ${hasHardware ? 'yes' : 'no'}, enrolled: ${enrolled ? 'yes' : 'no'}`;
    }),
    check('MMKV', () => {
      const storage = createMMKV({ id: 'diagnostics' });
      storage.set('ping', 'pong');
      const value = storage.getString('ping');
      storage.remove('ping');
      if (value !== 'pong') throw new Error('read-back failed');
      return 'read/write ok';
    }),
  ]);
}

const DIAG_DB = 'vaultlet-diagnostics.db';
const SQLITE_HEADER = 'SQLite format 3';

/**
 * Exercises the real security stack on-device with throwaway keys.
 * Never touches the user's vault keys, database or files (the PIN check only reads how
 * the PIN record is stored).
 */
export async function runSecurityDiagnostics(): Promise<DiagnosticResult[]> {
  const results: DiagnosticResult[] = [];

  results.push(
    await check('AES-256-GCM', () => {
      const key = randomBytes(32);
      const sealed = seal(key, utf8ToBytes('4111 1111 1111 1111'), 'diag');
      if (bytesToUtf8(open(key, sealed, 'diag')) !== '4111 1111 1111 1111') {
        throw new Error('round-trip mismatch');
      }
      try {
        open(randomBytes(32), sealed, 'diag');
        throw new Error('wrong key was accepted');
      } catch (error) {
        if (error instanceof Error && error.message === 'wrong key was accepted') throw error;
      }
      return 'round-trip ok, wrong key rejected';
    }),
  );

  results.push(
    await check('PIN key derivation', async () => {
      const started = Date.now();
      await deriveKey('123456', randomBytes(16), PIN_KDF_PARAMS);
      return `scrypt N=2^${Math.log2(PIN_KDF_PARAMS.N)} in ${Date.now() - started} ms`;
    }),
  );

  results.push(
    await check('Encrypted database', async () => {
      const key = bytesToHex(randomBytes(32));
      const openWith = (hexKey: string) => {
        const db = SQLite.openDatabaseSync(DIAG_DB);
        db.execSync(`PRAGMA key = "x'${hexKey}'";`);
        return db;
      };

      try {
        const db = openWith(key);
        db.execSync(
          "CREATE TABLE secrets (value TEXT); INSERT INTO secrets VALUES ('4111111111111111');",
        );
        db.closeSync();

        const raw = await new File(Paths.document, 'SQLite', DIAG_DB).bytes();
        const header = bytesToUtf8(raw.subarray(0, SQLITE_HEADER.length));
        if (header === SQLITE_HEADER) throw new Error('file header is plaintext SQLite');
        if (bytesToUtf8(raw).includes('4111111111111111'))
          throw new Error('plaintext found in file');

        const wrong = openWith(bytesToHex(randomBytes(32)));
        let wrongKeyRejected = false;
        try {
          wrong.getFirstSync('SELECT count(*) FROM sqlite_master');
        } catch {
          wrongKeyRejected = true;
        }
        wrong.closeSync();
        if (!wrongKeyRejected) throw new Error('wrong key was accepted');

        const right = openWith(key);
        const row = right.getFirstSync<{ value: string }>('SELECT value FROM secrets');
        right.closeSync();
        if (row?.value !== '4111111111111111') throw new Error('read-back failed');

        return `${raw.length} bytes on disk, no plaintext, wrong key rejected`;
      } finally {
        try {
          SQLite.deleteDatabaseSync(DIAG_DB);
        } catch {
          // Already removed.
        }
      }
    }),
  );

  results.push(
    await check('Encrypted file', async () => {
      const key = randomBytes(32);
      const payload = randomBytes(512 * 1024);
      const file = new File(Paths.cache, 'vaultlet-diagnostics.bin');
      try {
        file.create({ overwrite: true });
        file.write(seal(key, payload, 'diag-file'));
        const restored = open(key, await file.bytes(), 'diag-file');
        if (bytesToHex(restored) !== bytesToHex(payload)) throw new Error('round-trip mismatch');
        return `${Math.round(payload.length / 1024)} KB sealed and restored`;
      } finally {
        if (file.exists) file.delete();
      }
    }),
  );

  results.push(
    await check('Hardware key', async () => {
      if (!hardwareKeyAvailable()) throw new Error('not in this build');
      const alias = 'vaultlet.diagnostics.hw';
      const data = bytesToBase64(randomBytes(32));
      try {
        const first = await hardwareMac(alias, data, true);
        const second = await hardwareMac(alias, data, false);
        if (first !== second) throw new Error('answers differ');
        const info = await hardwareKeyInfo(alias);
        const where = info.strongBox ? 'StrongBox' : info.secureHardware ? 'TEE' : 'software';
        return `HMAC repeatable, key in ${where}`;
      } finally {
        await deleteHardwareKey(alias).catch(() => {});
      }
    }),
  );

  // The exact KEK path a v3 PIN record uses, on random input (no PIN, no vault key).
  results.push(
    await check('PIN key path', async () => {
      const stretched = randomBytes(32);
      try {
        const fresh = await newHardwareKek(stretched);
        const again = await hardwareKek(stretched);
        if (bytesToHex(fresh) !== bytesToHex(again)) throw new Error('KEKs differ');
        return 'hardware-bound KEK repeatable';
      } catch (error) {
        const cause = error instanceof Error ? error.cause : null;
        const why = cause instanceof Error ? `: ${cause.message}` : '';
        throw new Error(`${error instanceof Error ? error.message : String(error)}${why}`);
      }
    }),
  );

  // Reads only how the vault's PIN record is stored — no key material.
  results.push(
    await check('PIN key protection', async () => {
      const pin = await describePinProtection();
      if (pin.version == null) return 'no vault yet';
      if (pin.version !== 3) {
        const issue = pin.upgradeIssue ? `; last upgrade failed: ${pin.upgradeIssue}` : '';
        throw new Error(`v${pin.version}: scrypt only (unlock with the PIN to upgrade)${issue}`);
      }
      const where = pin.strongBox ? 'StrongBox' : pin.secureHardware ? 'TEE' : 'software';
      return `v3, bound to the ${where} key`;
    }),
  );

  return results;
}
