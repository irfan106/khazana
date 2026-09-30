import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { EntityType } from '../../../interfaces/common';
import type { ReminderKind, ReminderRepeat } from '../../../interfaces/reminder';

export const reminders = sqliteTable(
  'reminders',
  {
    id: text('id').primaryKey(),
    entityType: text('entity_type').$type<EntityType>().notNull(),
    entityId: text('entity_id').notNull(),
    kind: text('kind').$type<ReminderKind>().notNull(),
    leadDays: integer('lead_days').notNull(),
    fireAt: text('fire_at').notNull(),
    repeat: text('repeat').$type<ReminderRepeat>().notNull().default('none'),
    notificationId: text('notification_id'),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('reminders_entity_idx').on(table.entityType, table.entityId),
    index('reminders_fire_idx').on(table.fireAt),
  ],
);

export type ReminderRow = typeof reminders.$inferSelect;
