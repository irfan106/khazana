import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { CardKind, CardNetwork } from '../../../interfaces/card';

export const cards = sqliteTable(
  'cards',
  {
    id: text('id').primaryKey(),
    nickname: text('nickname').notNull(),
    issuer: text('issuer').notNull(),
    network: text('network').$type<CardNetwork>().notNull(),
    kind: text('kind').$type<CardKind>().notNull(),
    holderName: text('holder_name').notNull().default(''),
    /** Full card number. Whole DB is SQLCipher-encrypted; never selected for lists. */
    pan: text('pan').notNull(),
    last4: text('last4').notNull(),
    expMonth: integer('exp_month').notNull(),
    expYear: integer('exp_year').notNull(),
    cvv: text('cvv'),
    /** ATM / card PIN. Revealed only after biometrics. */
    pin: text('pin'),
    /** Bank account a debit card draws from. */
    accountId: text('account_id'),
    /** Month the card year (and annual fee) renews, 1–12. */
    renewalMonth: integer('renewal_month'),
    /** Own block-card number, overriding the bank's listed helpline. */
    helpline: text('helpline'),
    currency: text('currency').notNull().default('INR'),
    creditLimit: integer('credit_limit'),
    outstanding: integer('outstanding'),
    statementDay: integer('statement_day'),
    dueDay: integer('due_day'),
    themeId: text('theme_id').notNull(),
    isFrozen: integer('is_frozen', { mode: 'boolean' }).notNull().default(false),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    /** Whose this is (profiles.id); 'me' unless set. */
    profileId: text('profile_id').notNull().default('me'),
    sortOrder: real('sort_order').notNull(),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    archivedAt: text('archived_at'),
  },
  (table) => [index('cards_sort_idx').on(table.sortOrder)],
);

export type CardRow = typeof cards.$inferSelect;
export type NewCardRow = typeof cards.$inferInsert;
