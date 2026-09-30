import { index, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { EntityType } from '../../../interfaces/common';

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  color: text('color'),
  createdAt: text('created_at').notNull(),
});

export const entityTags = sqliteTable(
  'entity_tags',
  {
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    entityType: text('entity_type').$type<EntityType>().notNull(),
    entityId: text('entity_id').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tagId, table.entityType, table.entityId] }),
    index('entity_tags_entity_idx').on(table.entityType, table.entityId),
  ],
);

export type TagRow = typeof tags.$inferSelect;
