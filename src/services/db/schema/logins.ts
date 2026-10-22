import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { LoginCategory } from '../../../interfaces/login';

export const logins = sqliteTable(
  'logins',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    url: text('url'),
    username: text('username'),
    /** Whole DB is SQLCipher-encrypted; never selected for lists. */
    password: text('password').notNull(),
    category: text('category').$type<LoginCategory>().notNull(),
    /** Can hold recovery codes, so treated like the password. */
    notes: text('notes'),
    passwordChangedAt: text('password_changed_at').notNull(),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    /** Whose this is (profiles.id); 'me' unless set. */
    profileId: text('profile_id').notNull().default('me'),
    sortOrder: real('sort_order').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    archivedAt: text('archived_at'),
  },
  (table) => [index('logins_sort_idx').on(table.sortOrder)],
);

export type LoginRow = typeof logins.$inferSelect;
