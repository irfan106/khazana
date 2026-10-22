import { and, asc, eq, isNull, max, sql } from 'drizzle-orm';

import type {
  BankAccountPins,
  BankAccountSecret,
  BankAccountSummary,
  BankAccountUpdate,
  NewBankAccountInput,
} from '../../interfaces/account';
import { bankAccounts, cards } from '../db/schema';
import { ME_PROFILE_ID } from '../../interfaces/profile';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

/** Columns safe for lists — never the account number, login IDs or PINs. */
const summaryColumns = {
  id: bankAccounts.id,
  bank: bankAccounts.bank,
  nickname: bankAccounts.nickname,
  holderName: bankAccounts.holderName,
  accountType: bankAccounts.accountType,
  last4: bankAccounts.last4,
  ifsc: bankAccounts.ifsc,
  branch: bankAccounts.branch,
  upiId: bankAccounts.upiId,
  hasCustomerId: sql<number>`(${bankAccounts.customerId} IS NOT NULL)`,
  hasNetBankingId: sql<number>`(${bankAccounts.netBankingId} IS NOT NULL)`,
  hasMpin: sql<number>`(${bankAccounts.mpin} IS NOT NULL)`,
  hasUpiPin: sql<number>`(${bankAccounts.upiPin} IS NOT NULL)`,
  isFavorite: bankAccounts.isFavorite,
  profileId: bankAccounts.profileId,
  sortOrder: bankAccounts.sortOrder,
  notes: bankAccounts.notes,
  createdAt: bankAccounts.createdAt,
  updatedAt: bankAccounts.updatedAt,
};

type Flags = 'hasCustomerId' | 'hasNetBankingId' | 'hasMpin' | 'hasUpiPin';
type SummaryRow = Omit<BankAccountSummary, Flags> & Record<Flags, number | boolean>;

const toSummary = (row: SummaryRow): BankAccountSummary => ({
  ...row,
  hasCustomerId: Boolean(row.hasCustomerId),
  hasNetBankingId: Boolean(row.hasNetBankingId),
  hasMpin: Boolean(row.hasMpin),
  hasUpiPin: Boolean(row.hasUpiPin),
});

function normalizeAccountNumber(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 20) {
    throw new Error('Account number must be 6–20 digits.');
  }
  return digits;
}

/** Trimmed text, or null when empty. */
const textOrNull = (value: string | null | undefined) => value?.trim() || null;

/** MPIN and UPI PIN are 4 or 6 digits. */
function normalizePin(value: string | null | undefined): string | null {
  const pin = textOrNull(value);
  if (pin && !/^(\d{4}|\d{6})$/.test(pin)) throw new Error('PIN must be 4 or 6 digits.');
  return pin;
}

const normalizeIfsc = (value: string | null | undefined) =>
  textOrNull(value)?.toUpperCase() ?? null;

export function createAccountRepository(db: AppDatabase) {
  const active = isNull(bankAccounts.archivedAt);

  function get(id: string): BankAccountSummary | null {
    const row = db
      .select(summaryColumns)
      .from(bankAccounts)
      .where(and(eq(bankAccounts.id, id), active))
      .get();
    return row ? toSummary(row) : null;
  }

  function require(id: string): BankAccountSummary {
    const account = get(id);
    if (!account) throw new NotFoundError('Bank account', id);
    return account;
  }

  return {
    list(): BankAccountSummary[] {
      return db
        .select(summaryColumns)
        .from(bankAccounts)
        .where(active)
        .orderBy(asc(bankAccounts.sortOrder))
        .all()
        .map(toSummary);
    },

    get,

    /** Account number + login IDs. Call only for an explicit reveal / copy / edit. */
    getSecret(id: string): BankAccountSecret {
      const row = db
        .select({
          accountNumber: bankAccounts.accountNumber,
          customerId: bankAccounts.customerId,
          netBankingId: bankAccounts.netBankingId,
        })
        .from(bankAccounts)
        .where(and(eq(bankAccounts.id, id), active))
        .get();
      if (!row) throw new NotFoundError('Bank account', id);
      return row;
    },

    /** MPIN + UPI PIN. Call only after a fresh biometric check. */
    getPins(id: string): BankAccountPins {
      const row = db
        .select({ mpin: bankAccounts.mpin, upiPin: bankAccounts.upiPin })
        .from(bankAccounts)
        .where(and(eq(bankAccounts.id, id), active))
        .get();
      if (!row) throw new NotFoundError('Bank account', id);
      return row;
    },

    create(input: NewBankAccountInput): BankAccountSummary {
      const accountNumber = normalizeAccountNumber(input.accountNumber);
      const timestamp = nowIso();
      const top = db
        .select({ value: max(bankAccounts.sortOrder) })
        .from(bankAccounts)
        .get();
      const id = newId();
      const bank = input.bank.trim();

      db.insert(bankAccounts)
        .values({
          id,
          bank,
          nickname: input.nickname?.trim() || bank,
          holderName: input.holderName?.trim() ?? '',
          accountType: input.accountType,
          accountNumber,
          last4: accountNumber.slice(-4),
          ifsc: normalizeIfsc(input.ifsc),
          branch: textOrNull(input.branch),
          upiId: textOrNull(input.upiId),
          customerId: textOrNull(input.customerId),
          netBankingId: textOrNull(input.netBankingId),
          mpin: normalizePin(input.mpin),
          upiPin: normalizePin(input.upiPin),
          isFavorite: input.isFavorite ?? false,
          profileId: input.profileId ?? ME_PROFILE_ID,
          sortOrder: (top?.value ?? 0) + 1,
          notes: textOrNull(input.notes),
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();

      return require(id);
    },

    update(id: string, patch: BankAccountUpdate): BankAccountSummary {
      const current = require(id);
      const { accountNumber, ifsc, mpin, upiPin, bank, nickname, ...rest } = definedOnly(patch);
      const changes: Partial<typeof bankAccounts.$inferInsert> = { updatedAt: nowIso() };

      for (const [key, value] of Object.entries(rest)) {
        (changes as Record<string, unknown>)[key] =
          typeof value === 'string' || value === null ? textOrNull(value) : value;
      }
      if (patch.holderName !== undefined) changes.holderName = patch.holderName?.trim() ?? '';
      if (bank !== undefined) changes.bank = bank.trim();
      if (nickname !== undefined) {
        changes.nickname = nickname?.trim() || (changes.bank ?? current.bank);
      }
      if (accountNumber !== undefined) {
        changes.accountNumber = normalizeAccountNumber(accountNumber);
        changes.last4 = changes.accountNumber.slice(-4);
      }
      if (ifsc !== undefined) changes.ifsc = normalizeIfsc(ifsc);
      if (mpin !== undefined) changes.mpin = normalizePin(mpin);
      if (upiPin !== undefined) changes.upiPin = normalizePin(upiPin);

      db.update(bankAccounts).set(changes).where(eq(bankAccounts.id, id)).run();
      return require(id);
    },

    /** Deletes the account; cards that drew from it stay, unlinked. */
    remove(id: string): void {
      db.transaction((tx) => {
        tx.update(cards).set({ accountId: null }).where(eq(cards.accountId, id)).run();
        tx.delete(bankAccounts).where(eq(bankAccounts.id, id)).run();
      });
    },
  };
}

export type AccountRepository = ReturnType<typeof createAccountRepository>;
