import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const documentBundles = sqliteTable('document_bundles', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  presetId: text('preset_id'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const documentBundleItems = sqliteTable(
  'document_bundle_items',
  {
    bundleId: text('bundle_id').notNull(),
    documentId: text('document_id').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bundleId, table.documentId] }),
    index('document_bundle_items_doc_idx').on(table.documentId),
  ],
);

/** Renewal checklist items ticked off, per document. Cleared when the expiry changes. */
export const renewalChecks = sqliteTable(
  'renewal_checks',
  {
    documentId: text('document_id').notNull(),
    itemId: text('item_id').notNull(),
    doneAt: text('done_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.documentId, table.itemId] })],
);
