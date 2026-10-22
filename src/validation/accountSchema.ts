import { z } from 'zod';

import type { AccountType, NewBankAccountInput } from '@/interfaces';
import { onlyDigits } from '@/utils/cardNetwork';

export const ACCOUNT_TYPES = [
  'savings',
  'current',
  'salary',
  'nre',
  'nro',
  'other',
] as const satisfies readonly AccountType[];

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_ID = /^[\w.-]{2,}@[a-z][a-z0-9.]{1,}$/i;
const BANK_PIN = /^(\d{4}|\d{6})$/;

const optionalPin = z
  .string()
  .trim()
  .refine((value) => value === '' || BANK_PIN.test(value), { message: 'PINs are 4 or 6 digits.' });

/** Raw form values (strings, as typed). `toAccountInput` converts them for storage. */
export const accountFormSchema = z.object({
  bank: z.string().trim().min(1, 'Which bank is this account with?').max(40),
  nickname: z.string().trim().max(30, 'Keep it under 30 characters.'),
  holderName: z.string().trim().max(40, 'Keep it under 40 characters.'),
  accountType: z.enum(ACCOUNT_TYPES),
  accountNumber: z.string().refine(
    (value) => {
      const digits = onlyDigits(value);
      return digits.length >= 6 && digits.length <= 20;
    },
    { message: 'Account numbers are 6–20 digits.' },
  ),
  ifsc: z
    .string()
    .trim()
    .refine((value) => value === '' || IFSC.test(value.toUpperCase()), {
      message: 'IFSC looks like HDFC0001234.',
    }),
  branch: z.string().trim().max(60),
  upiId: z
    .string()
    .trim()
    .refine((value) => value === '' || UPI_ID.test(value), {
      message: 'A UPI ID looks like name@bank.',
    }),
  customerId: z.string().trim().max(30),
  netBankingId: z.string().trim().max(40),
  /** Empty while editing means "keep the saved PIN". */
  mpin: optionalPin,
  upiPin: optionalPin,
  removeMpin: z.boolean(),
  removeUpiPin: z.boolean(),
  notes: z.string().trim().max(500),
  /** Whose this is (profile id). */
  profileId: z.string().min(1),
});

export type AccountFormValues = z.infer<typeof accountFormSchema>;

export const emptyAccountForm = (profileId = 'me'): AccountFormValues => ({
  profileId,
  bank: '',
  nickname: '',
  holderName: '',
  accountType: 'savings',
  accountNumber: '',
  ifsc: '',
  branch: '',
  upiId: '',
  customerId: '',
  netBankingId: '',
  mpin: '',
  upiPin: '',
  removeMpin: false,
  removeUpiPin: false,
  notes: '',
});

/** Typed PIN replaces, "remove" clears, empty keeps. */
const pinChange = (typed: string, remove: boolean) => (typed ? typed : remove ? null : undefined);

/** Validated form values → repository input. */
export function toAccountInput(values: AccountFormValues): NewBankAccountInput {
  return {
    bank: values.bank.trim(),
    nickname: values.nickname.trim(),
    holderName: values.holderName.trim().toUpperCase(),
    accountType: values.accountType,
    accountNumber: onlyDigits(values.accountNumber),
    ifsc: values.ifsc.trim().toUpperCase() || null,
    branch: values.branch.trim() || null,
    upiId: values.upiId.trim().toLowerCase() || null,
    customerId: values.customerId.trim() || null,
    netBankingId: values.netBankingId.trim() || null,
    mpin: pinChange(values.mpin.trim(), values.removeMpin),
    upiPin: pinChange(values.upiPin.trim(), values.removeUpiPin),
    notes: values.notes.trim() || null,
    profileId: values.profileId,
  };
}
