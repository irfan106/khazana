import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

export type Schema = typeof schema;

/**
 * Driver-agnostic handle: the app uses expo-sqlite (SQLCipher); tests use better-sqlite3.
 * Both are synchronous SQLite drivers, so repositories are written once against this type.
 */
export type AppDatabase = BaseSQLiteDatabase<'sync', unknown, Schema>;
