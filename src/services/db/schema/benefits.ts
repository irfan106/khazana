import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { BenefitCategory } from '../../../interfaces/benefit';

export const cardBenefits = sqliteTable(
  'card_benefits',
  {
    id: text('id').primaryKey(),
    cardId: text('card_id').notNull(),
    category: text('category').$type<BenefitCategory>().notNull(),
    merchant: text('merchant'),
    rewardRate: real('reward_rate'),
    description: text('description').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('card_benefits_card_idx').on(table.cardId)],
);

export const cardMilestones = sqliteTable(
  'card_milestones',
  {
    id: text('id').primaryKey(),
    cardId: text('card_id').notNull(),
    title: text('title').notNull(),
    /** Minor units. */
    target: integer('target').notNull(),
    spent: integer('spent').notNull().default(0),
    periodStart: text('period_start').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('card_milestones_card_idx').on(table.cardId)],
);
