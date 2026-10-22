import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { DocumentFileRole, DocumentType } from '../../../interfaces/document';

export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    type: text('type').$type<DocumentType>().notNull(),
    title: text('title').notNull(),
    number: text('number'),
    holderName: text('holder_name'),
    issuedOn: text('issued_on'),
    expiresOn: text('expires_on'),
    issuer: text('issuer'),
    /** Type-specific fields as JSON. */
    fields: text('fields').notNull().default('{}'),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    /** Whose this is (profiles.id); 'me' unless set. */
    profileId: text('profile_id').notNull().default('me'),
    sortOrder: real('sort_order').notNull(),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    archivedAt: text('archived_at'),
  },
  (table) => [
    index('documents_sort_idx').on(table.sortOrder),
    index('documents_expiry_idx').on(table.expiresOn),
  ],
);

export const documentFiles = sqliteTable(
  'document_files',
  {
    /** Same id as the encrypted blob in the file store. */
    id: text('id').primaryKey(),
    documentId: text('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    role: text('role').$type<DocumentFileRole>().notNull(),
    mime: text('mime').notNull(),
    size: integer('size').notNull(),
    position: integer('position').notNull(),
    hasThumbnail: integer('has_thumbnail', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('document_files_doc_idx').on(table.documentId, table.position)],
);

export type DocumentRow = typeof documents.$inferSelect;
export type DocumentFileRow = typeof documentFiles.$inferSelect;
