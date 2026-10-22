import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Tidy-up suggestions the user chose to ignore, by suggestion key. */
export const tidyDismissals = sqliteTable('tidy_dismissals', {
  key: text('key').primaryKey(),
  dismissedAt: text('dismissed_at').notNull(),
});
