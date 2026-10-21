import { asc, eq } from 'drizzle-orm';

import type {
  BenefitUpdate,
  CardBenefit,
  CardMilestone,
  MilestoneUpdate,
  NewBenefitInput,
  NewMilestoneInput,
} from '../../interfaces/benefit';
import { cardBenefits, cardMilestones } from '../db/schema';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

const textOrNull = (value: string | null | undefined) => value?.trim() || null;

function normalizeRate(rate: number | null | undefined): number | null {
  if (rate == null) return null;
  if (!Number.isFinite(rate) || rate < 0 || rate > 100)
    throw new Error('Reward rate must be 0–100%.');
  return Math.round(rate * 100) / 100;
}

function requireDescription(description: string): string {
  const value = description.trim();
  if (!value) throw new Error('Describe the benefit.');
  return value;
}

function assertAmount(value: number, label: string) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${label} must be a positive amount.`);
}

/** Card perks: rates by category, used to suggest which card to pay with. */
export function createBenefitRepository(db: AppDatabase) {
  function get(id: string): CardBenefit {
    const row = db.select().from(cardBenefits).where(eq(cardBenefits.id, id)).get();
    if (!row) throw new NotFoundError('Benefit', id);
    return row;
  }

  return {
    list(): CardBenefit[] {
      return db.select().from(cardBenefits).orderBy(asc(cardBenefits.createdAt)).all();
    },

    get,

    create(input: NewBenefitInput): CardBenefit {
      const timestamp = nowIso();
      const id = newId();
      db.insert(cardBenefits)
        .values({
          id,
          cardId: input.cardId,
          category: input.category,
          merchant: textOrNull(input.merchant),
          rewardRate: normalizeRate(input.rewardRate),
          description: requireDescription(input.description),
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
      return get(id);
    },

    update(id: string, patch: BenefitUpdate): CardBenefit {
      get(id);
      const { merchant, rewardRate, description, category } = definedOnly(patch);
      const changes: Partial<typeof cardBenefits.$inferInsert> = { updatedAt: nowIso() };
      if (category !== undefined) changes.category = category;
      if (merchant !== undefined) changes.merchant = textOrNull(merchant);
      if (rewardRate !== undefined) changes.rewardRate = normalizeRate(rewardRate);
      if (description !== undefined) changes.description = requireDescription(description);
      db.update(cardBenefits).set(changes).where(eq(cardBenefits.id, id)).run();
      return get(id);
    },

    remove(id: string): void {
      db.delete(cardBenefits).where(eq(cardBenefits.id, id)).run();
    },
  };
}

/** Spend targets per card year (fee waivers, milestone bonuses). */
export function createMilestoneRepository(db: AppDatabase) {
  function get(id: string): CardMilestone {
    const row = db.select().from(cardMilestones).where(eq(cardMilestones.id, id)).get();
    if (!row) throw new NotFoundError('Spend target', id);
    return row;
  }

  return {
    list(): CardMilestone[] {
      return db.select().from(cardMilestones).orderBy(asc(cardMilestones.createdAt)).all();
    },

    get,

    create(input: NewMilestoneInput): CardMilestone {
      const title = input.title.trim();
      if (!title) throw new Error('Name the target.');
      assertAmount(input.target, 'Target');
      if (input.target === 0) throw new Error('Target must be more than zero.');
      const spent = input.spent ?? 0;
      assertAmount(spent, 'Spent');
      const timestamp = nowIso();
      const id = newId();
      db.insert(cardMilestones)
        .values({
          id,
          cardId: input.cardId,
          title,
          target: input.target,
          spent,
          periodStart: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
      return get(id);
    },

    update(id: string, patch: MilestoneUpdate): CardMilestone {
      get(id);
      const { title, target, spent } = definedOnly(patch);
      const changes: Partial<typeof cardMilestones.$inferInsert> = { updatedAt: nowIso() };
      if (title !== undefined) {
        if (!title.trim()) throw new Error('Name the target.');
        changes.title = title.trim();
      }
      if (target !== undefined) {
        assertAmount(target, 'Target');
        if (target === 0) throw new Error('Target must be more than zero.');
        changes.target = target;
      }
      if (spent !== undefined) {
        assertAmount(spent, 'Spent');
        changes.spent = spent;
      }
      db.update(cardMilestones).set(changes).where(eq(cardMilestones.id, id)).run();
      return get(id);
    },

    /** Adds a purchase to the running total. */
    addSpend(id: string, amount: number): CardMilestone {
      assertAmount(amount, 'Amount');
      const current = get(id);
      db.update(cardMilestones)
        .set({ spent: current.spent + amount, updatedAt: nowIso() })
        .where(eq(cardMilestones.id, id))
        .run();
      return get(id);
    },

    /** New card year: back to zero. */
    reset(id: string): CardMilestone {
      get(id);
      const timestamp = nowIso();
      db.update(cardMilestones)
        .set({ spent: 0, periodStart: timestamp, updatedAt: timestamp })
        .where(eq(cardMilestones.id, id))
        .run();
      return get(id);
    },

    remove(id: string): void {
      db.delete(cardMilestones).where(eq(cardMilestones.id, id)).run();
    },
  };
}

export type BenefitRepository = ReturnType<typeof createBenefitRepository>;
export type MilestoneRepository = ReturnType<typeof createMilestoneRepository>;
