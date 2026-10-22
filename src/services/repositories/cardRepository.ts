import { and, asc, eq, isNull, max, sql } from 'drizzle-orm';

import type { CardSecret, CardSummary, CardUpdate, NewCardInput } from '../../interfaces/card';
import { cardBenefits, cardMilestones, cards, entityTags, reminders } from '../db/schema';
import { ME_PROFILE_ID } from '../../interfaces/profile';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

/** Columns safe for lists — never the full number or CVV. */
const summaryColumns = {
  id: cards.id,
  nickname: cards.nickname,
  issuer: cards.issuer,
  network: cards.network,
  kind: cards.kind,
  holderName: cards.holderName,
  last4: cards.last4,
  expMonth: cards.expMonth,
  expYear: cards.expYear,
  hasCvv: sql<number>`(${cards.cvv} IS NOT NULL)`,
  hasPin: sql<number>`(${cards.pin} IS NOT NULL)`,
  accountId: cards.accountId,
  renewalMonth: cards.renewalMonth,
  helpline: cards.helpline,
  currency: cards.currency,
  creditLimit: cards.creditLimit,
  outstanding: cards.outstanding,
  statementDay: cards.statementDay,
  dueDay: cards.dueDay,
  themeId: cards.themeId,
  isFrozen: cards.isFrozen,
  isFavorite: cards.isFavorite,
  profileId: cards.profileId,
  sortOrder: cards.sortOrder,
  notes: cards.notes,
  createdAt: cards.createdAt,
  updatedAt: cards.updatedAt,
};

type SummaryRow = Omit<CardSummary, 'hasCvv' | 'hasPin'> & {
  hasCvv: number | boolean;
  hasPin: number | boolean;
};

const toSummary = (row: SummaryRow): CardSummary => ({
  ...row,
  hasCvv: Boolean(row.hasCvv),
  hasPin: Boolean(row.hasPin),
});

/** Card PINs are 4–6 digits. */
function normalizePin(pin: string | null | undefined): string | null {
  const value = pin?.trim() ?? '';
  if (!value) return null;
  if (!/^\d{4,6}$/.test(value)) throw new Error('PIN must be 4–6 digits.');
  return value;
}

function normalizePan(pan: string): string {
  const digits = pan.replace(/\D/g, '');
  if (digits.length < 12 || digits.length > 19) {
    throw new Error('Card number must be 12–19 digits.');
  }
  return digits;
}

function normalizeRenewalMonth(month: number | null | undefined): number | null {
  if (month == null) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12)
    throw new Error('Invalid renewal month.');
  return month;
}

const normalizeHelpline = (value: string | null | undefined) => value?.trim() || null;

function assertExpiry(month: number, year: number) {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error('Invalid expiry month.');
  if (!Number.isInteger(year) || year < 2000 || year > 2100)
    throw new Error('Invalid expiry year.');
}

export function createCardRepository(db: AppDatabase) {
  const active = isNull(cards.archivedAt);

  function get(id: string): CardSummary | null {
    const row = db
      .select(summaryColumns)
      .from(cards)
      .where(and(eq(cards.id, id), active))
      .get();
    return row ? toSummary(row) : null;
  }

  function require(id: string): CardSummary {
    const card = get(id);
    if (!card) throw new NotFoundError('Card', id);
    return card;
  }

  return {
    list(): CardSummary[] {
      return db
        .select(summaryColumns)
        .from(cards)
        .where(active)
        .orderBy(asc(cards.sortOrder))
        .all()
        .map(toSummary);
    },

    get,

    /** Full number + CVV. Call only for an explicit reveal / copy / share. */
    getSecret(id: string): CardSecret {
      const row = db
        .select({ pan: cards.pan, cvv: cards.cvv })
        .from(cards)
        .where(and(eq(cards.id, id), active))
        .get();
      if (!row) throw new NotFoundError('Card', id);
      return row;
    },

    /** ATM / card PIN. Call only after a fresh biometric check. */
    getPin(id: string): string | null {
      const row = db
        .select({ pin: cards.pin })
        .from(cards)
        .where(and(eq(cards.id, id), active))
        .get();
      if (!row) throw new NotFoundError('Card', id);
      return row.pin;
    },

    create(input: NewCardInput): CardSummary {
      const pan = normalizePan(input.pan);
      assertExpiry(input.expMonth, input.expYear);
      const timestamp = nowIso();
      const top = db
        .select({ value: max(cards.sortOrder) })
        .from(cards)
        .get();
      const id = newId();

      db.insert(cards)
        .values({
          id,
          nickname: input.nickname.trim(),
          issuer: input.issuer.trim(),
          network: input.network,
          kind: input.kind,
          holderName: input.holderName.trim(),
          pan,
          last4: pan.slice(-4),
          cvv: input.cvv?.trim() || null,
          pin: normalizePin(input.pin),
          accountId: input.accountId ?? null,
          renewalMonth: normalizeRenewalMonth(input.renewalMonth),
          helpline: normalizeHelpline(input.helpline),
          expMonth: input.expMonth,
          expYear: input.expYear,
          currency: input.currency ?? 'INR',
          creditLimit: input.creditLimit ?? null,
          outstanding: input.outstanding ?? null,
          statementDay: input.statementDay ?? null,
          dueDay: input.dueDay ?? null,
          themeId: input.themeId,
          isFrozen: input.isFrozen ?? false,
          isFavorite: input.isFavorite ?? false,
          profileId: input.profileId ?? ME_PROFILE_ID,
          sortOrder: (top?.value ?? 0) + 1,
          notes: input.notes ?? null,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();

      return require(id);
    },

    update(id: string, patch: CardUpdate): CardSummary {
      require(id);
      const { pan, cvv, pin, expMonth, expYear, renewalMonth, helpline, ...rest } =
        definedOnly(patch);
      const changes: Partial<typeof cards.$inferInsert> = { ...rest, updatedAt: nowIso() };

      if (pan !== undefined) {
        changes.pan = normalizePan(pan);
        changes.last4 = changes.pan.slice(-4);
      }
      if (cvv !== undefined) changes.cvv = cvv?.trim() || null;
      if (pin !== undefined) changes.pin = normalizePin(pin);
      if (renewalMonth !== undefined) changes.renewalMonth = normalizeRenewalMonth(renewalMonth);
      if (helpline !== undefined) changes.helpline = normalizeHelpline(helpline);
      if (expMonth !== undefined || expYear !== undefined) {
        const current = require(id);
        const month = expMonth ?? current.expMonth;
        const year = expYear ?? current.expYear;
        assertExpiry(month, year);
        changes.expMonth = month;
        changes.expYear = year;
      }

      db.update(cards).set(changes).where(eq(cards.id, id)).run();
      return require(id);
    },

    /** Places the card between neighbours (fractional ordering — no bulk rewrites). */
    move(id: string, sortOrder: number): void {
      db.update(cards).set({ sortOrder, updatedAt: nowIso() }).where(eq(cards.id, id)).run();
    },

    /** Deletes the card plus its reminders, tag links, benefits and spend targets. */
    remove(id: string): void {
      db.transaction((tx) => {
        tx.delete(reminders)
          .where(and(eq(reminders.entityType, 'card'), eq(reminders.entityId, id)))
          .run();
        tx.delete(entityTags)
          .where(and(eq(entityTags.entityType, 'card'), eq(entityTags.entityId, id)))
          .run();
        tx.delete(cardBenefits).where(eq(cardBenefits.cardId, id)).run();
        tx.delete(cardMilestones).where(eq(cardMilestones.cardId, id)).run();
        tx.delete(cards).where(eq(cards.id, id)).run();
      });
    },
  };
}

export type CardRepository = ReturnType<typeof createCardRepository>;
