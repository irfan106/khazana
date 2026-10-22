import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { AccountType } from '../../../interfaces/account';

export const bankAccounts = sqliteTable(
  'bank_accounts',
  {
    id: text('id').primaryKey(),
    bank: text('bank').notNull(),
    nickname: text('nickname').notNull(),
    holderName: text('holder_name').notNull().default(''),
    accountType: text('account_type').$type<AccountType>().notNull(),
    /** Whole DB is SQLCipher-encrypted; never selected for lists. */
    accountNumber: text('account_number').notNull(),
    last4: text('last4').notNull(),
    ifsc: text('ifsc'),
    branch: text('branch'),
    upiId: text('upi_id'),
    customerId: text('customer_id'),
    netBankingId: text('net_banking_id'),
    mpin: text('mpin'),
    upiPin: text('upi_pin'),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    /** Whose this is (profiles.id); 'me' unless set. */
    profileId: text('profile_id').notNull().default('me'),
    sortOrder: real('sort_order').notNull(),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    archivedAt: text('archived_at'),
  },
  (table) => [index('bank_accounts_sort_idx').on(table.sortOrder)],
);

export type BankAccountRow = typeof bankAccounts.$inferSelect;
