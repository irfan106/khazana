import type { AccountType } from '@/interfaces';

import { onlyDigits } from './cardNetwork';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  savings: 'Savings',
  current: 'Current',
  salary: 'Salary',
  nre: 'NRE',
  nro: 'NRO',
  other: 'Other',
};

/** Groups digits in fours for display: 5010 0123 4567 89. */
export function formatAccountNumber(value: string): string {
  return onlyDigits(value)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
    .trim();
}

/** Masked for lists and before a reveal: •••• 4567. */
export const maskAccountNumber = (last4: string) => `•••• ${last4}`;
