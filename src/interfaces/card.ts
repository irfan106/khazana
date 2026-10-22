import type { CurrencyCode, EntityId, MinorUnits, Timestamps } from './common';

export type CardNetwork =
  'visa' | 'mastercard' | 'rupay' | 'amex' | 'discover' | 'diners' | 'jcb' | 'maestro' | 'other';

export type CardKind = 'credit' | 'debit' | 'prepaid' | 'forex';

/**
 * Everything the UI may show in lists and on the card face.
 * Deliberately excludes the full number and CVV — fetch those with `getSecret`.
 */
export interface CardSummary extends Timestamps {
  id: EntityId;
  nickname: string;
  issuer: string;
  network: CardNetwork;
  kind: CardKind;
  holderName: string;
  last4: string;
  expMonth: number;
  expYear: number;
  hasCvv: boolean;
  hasPin: boolean;
  /** Linked bank account (debit cards). */
  accountId: string | null;
  /** Month the card year renews, 1–12. */
  renewalMonth: number | null;
  /** Own block-card number; null uses the bank's listed one. */
  helpline: string | null;
  currency: CurrencyCode;
  creditLimit: MinorUnits | null;
  outstanding: MinorUnits | null;
  /** Day of month, 1–31. */
  statementDay: number | null;
  dueDay: number | null;
  themeId: string;
  isFrozen: boolean;
  isFavorite: boolean;
  /** Whose this is. */
  profileId: EntityId;
  sortOrder: number;
  notes: string | null;
}

export interface CardSecret {
  pan: string;
  cvv: string | null;
}

export interface NewCardInput {
  nickname: string;
  issuer: string;
  network: CardNetwork;
  kind: CardKind;
  holderName: string;
  /** Digits only. */
  pan: string;
  cvv?: string | null;
  pin?: string | null;
  accountId?: string | null;
  renewalMonth?: number | null;
  helpline?: string | null;
  expMonth: number;
  expYear: number;
  currency?: CurrencyCode;
  creditLimit?: MinorUnits | null;
  outstanding?: MinorUnits | null;
  statementDay?: number | null;
  dueDay?: number | null;
  themeId: string;
  isFrozen?: boolean;
  isFavorite?: boolean;
  /** Defaults to the phone owner ('me'). */
  profileId?: EntityId;
  notes?: string | null;
}

export type CardUpdate = Partial<NewCardInput>;
