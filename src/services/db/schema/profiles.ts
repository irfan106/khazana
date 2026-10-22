import { real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { ProfileRelation } from '../../../interfaces/profile';

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  relation: text('relation').$type<ProfileRelation>().notNull(),
  color: text('color').notNull(),
  sortOrder: real('sort_order').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});
