import type { EntityId, Timestamps } from './common';

export type AccountType = 'savings' | 'current' | 'salary' | 'nre' | 'nro' | 'other';

/**
 * What lists and the detail header may show. The account number, login IDs and
 * PINs stay out — fetch them with `getSecret` / `getPins` on an explicit reveal.
 */
export interface BankAccountSummary extends Timestamps {
  id: EntityId;
  bank: string;
  nickname: string;
  holderName: string;
  accountType: AccountType;
  last4: string;
  ifsc: string | null;
  branch: string | null;
  /** UPI IDs are meant to be shared, so they're not treated as secret. */
  upiId: string | null;
  hasCustomerId: boolean;
  hasNetBankingId: boolean;
  hasMpin: boolean;
  hasUpiPin: boolean;
  isFavorite: boolean;
  /** Whose this is. */
  profileId: EntityId;
  sortOrder: number;
  notes: string | null;
}

/** Shown after the usual reveal check. */
export interface BankAccountSecret {
  accountNumber: string;
  customerId: string | null;
  netBankingId: string | null;
}

/** Shown only after biometrics, every single time. */
export interface BankAccountPins {
  mpin: string | null;
  upiPin: string | null;
}

export interface NewBankAccountInput {
  bank: string;
  nickname?: string;
  holderName?: string;
  accountType: AccountType;
  /** Digits only. */
  accountNumber: string;
  ifsc?: string | null;
  branch?: string | null;
  upiId?: string | null;
  customerId?: string | null;
  netBankingId?: string | null;
  mpin?: string | null;
  upiPin?: string | null;
  isFavorite?: boolean;
  /** Defaults to the phone owner ('me'). */
  profileId?: EntityId;
  notes?: string | null;
}

/** `undefined` keeps a value, `null` clears it. */
export type BankAccountUpdate = Partial<NewBankAccountInput>;
