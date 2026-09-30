import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import QuickCrypto from 'react-native-quick-crypto';
import { createMMKV } from 'react-native-mmkv';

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

/** Verifies every native module from Phase 0 is linked into the dev build. Dev-only. */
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
    check('Quick Crypto', () => {
      const bytes = QuickCrypto.randomBytes(16);
      return `${bytes.length} random bytes`;
    }),
    check('Secure Store', async () => {
      const available = await SecureStore.isAvailableAsync();
      if (!available) throw new Error('unavailable');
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
