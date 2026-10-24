import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';

import { bytesToHex } from '../crypto';
import migrations from './migrations/migrations';
import * as schema from './schema';
import type { AppDatabase } from './types';

export const DATABASE_NAME = 'vaultlet.db';

let connection: SQLite.SQLiteDatabase | null = null;
let database: AppDatabase | null = null;

export class DatabaseKeyError extends Error {
  constructor() {
    super('Database key rejected — the file is encrypted with a different key.');
    this.name = 'DatabaseKeyError';
  }
}

/**
 * Opens (creating if needed) the SQLCipher database with the vault DEK and runs migrations.
 * The DEK is passed as a raw 256-bit key (`x'…'`), so SQLCipher skips its own KDF.
 */
export async function openVaultDatabase(key: Uint8Array): Promise<AppDatabase> {
  if (database) return database;

  const sqlite = SQLite.openDatabaseSync(DATABASE_NAME);
  try {
    // Hex-only literal: no injection surface.
    sqlite.execSync(`PRAGMA key = "x'${bytesToHex(key)}'";`);
    sqlite.execSync('PRAGMA cipher_memory_security = ON;');
    try {
      // First read fails if the key is wrong.
      sqlite.getFirstSync('SELECT count(*) AS n FROM sqlite_master;');
    } catch {
      throw new DatabaseKeyError();
    }
    sqlite.execSync('PRAGMA foreign_keys = ON;');
    sqlite.execSync('PRAGMA journal_mode = WAL;');

    const db = drizzle(sqlite, { schema });
    await migrate(db, migrations);

    connection = sqlite;
    database = db as unknown as AppDatabase;
    return database;
  } catch (error) {
    sqlite.closeSync();
    throw error;
  }
}

export function getDatabase(): AppDatabase {
  if (!database) throw new Error('Database is not open — unlock the vault first.');
  return database;
}

export function isDatabaseOpen(): boolean {
  return database != null;
}

export function closeVaultDatabase(): void {
  database = null;
  if (connection) {
    try {
      connection.closeSync();
    } finally {
      connection = null;
    }
  }
}

/** Irreversible. Closes and deletes the database file. */
/** Whether the encrypted database file is on disk (opened or not). */
export function vaultDatabaseExists(): boolean {
  try {
    // A plain path on Android (filesDir/SQLite); File wants a URI.
    const directory = String(SQLite.defaultDatabaseDirectory);
    const uri = directory.startsWith('/') ? `file://${directory}` : directory;
    return new File(uri, DATABASE_NAME).exists;
  } catch {
    return false;
  }
}

export function deleteVaultDatabase(): void {
  closeVaultDatabase();
  try {
    SQLite.deleteDatabaseSync(DATABASE_NAME);
  } catch {
    // Already gone.
  }
}
