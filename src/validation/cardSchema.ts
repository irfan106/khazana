import { z } from 'zod';

import type { CardKind, CardNetwork, NewCardInput } from '@/interfaces';
import { cvvLengthFor, isValidLengthFor, onlyDigits } from '@/utils/cardNetwork';
import { parseExpiry } from '@/utils/expiry';
import { isValidLuhn } from '@/utils/luhn';
import { parseMoneyInput } from '@/utils/money';

const NETWORKS = [
  'visa',
  'mastercard',
  'rupay',
  'amex',
  'discover',
  'diners',
  'jcb',
  'maestro',
  'other',
] as const satisfies readonly CardNetwork[];

const KINDS = ['credit', 'debit', 'prepaid', 'forex'] as const satisfies readonly CardKind[];

const optionalDay = z
  .string()
  .trim()
  .refine((value) => value === '' || (/^\d{1,2}$/.test(value) && +value >= 1 && +value <= 31), {
    message: 'Pick a day between 1 and 31.',
  });

const optionalMoney = z
  .string()
  .trim()
  .refine((value) => value === '' || parseMoneyInput(value) != null, {
    message: 'Enter an amount.',
  });

/** Raw form values (strings, as typed). `toNewCardInput` converts them for storage. */
export const cardFormSchema = z
  .object({
    number: z.string(),
    network: z.enum(NETWORKS),
    expiry: z.string().refine((value) => parseExpiry(value) != null, {
      message: 'Use MM/YY, e.g. 09/32.',
    }),
    holderName: z.string().trim().max(40, 'Keep it under 40 characters.'),
    cvv: z.string().trim(),
    /** Empty while editing means "keep the saved PIN". */
    pin: z
      .string()
      .trim()
      .refine((value) => value === '' || /^\d{4,6}$/.test(value), {
        message: 'A card PIN is 4–6 digits.',
      }),
    removePin: z.boolean(),
    /** Linked bank account id, or '' for none (debit cards). */
    accountId: z.string(),
    /** '' or '1'–'12'. */
    renewalMonth: z.string().refine((value) => value === '' || (+value >= 1 && +value <= 12)),
    helpline: z
      .string()
      .trim()
      .refine((value) => value === '' || /^\+?[\d\s-]{3,20}$/.test(value), {
        message: 'Digits only, e.g. 1800 123 4567.',
      }),
    issuer: z.string().trim().min(1, 'Which bank issued this card?').max(40),
    nickname: z.string().trim().max(30, 'Keep it under 30 characters.'),
    kind: z.enum(KINDS),
    creditLimit: optionalMoney,
    outstanding: optionalMoney,
    statementDay: optionalDay,
    dueDay: optionalDay,
    themeId: z.string().min(1),
    notes: z.string().trim().max(500),
    profileId: z.string().min(1),
  })
  .superRefine((values, ctx) => {
    const digits = onlyDigits(values.number);
    if (digits.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['number'], message: 'Enter the card number.' });
    } else if (!isValidLengthFor(values.network, digits)) {
      ctx.addIssue({
        code: 'custom',
        path: ['number'],
        message: 'This number is too short or long.',
      });
    } else if (!isValidLuhn(digits)) {
      ctx.addIssue({
        code: 'custom',
        path: ['number'],
        message: "This number doesn't look right. Check the digits.",
      });
    }

    if (values.cvv && !new RegExp(`^\\d{${cvvLengthFor(values.network)}}$`).test(values.cvv)) {
      ctx.addIssue({
        code: 'custom',
        path: ['cvv'],
        message: `CVV is ${cvvLengthFor(values.network)} digits.`,
      });
    }
  });

export type CardFormValues = z.infer<typeof cardFormSchema>;

export const emptyCardForm = (
  themeId: string,
  kind: CardKind = 'credit',
  profileId = 'me',
): CardFormValues => ({
  profileId,
  number: '',
  network: 'other',
  expiry: '',
  holderName: '',
  cvv: '',
  pin: '',
  removePin: false,
  accountId: '',
  renewalMonth: '',
  helpline: '',
  issuer: '',
  nickname: '',
  kind,
  creditLimit: '',
  outstanding: '',
  statementDay: '',
  dueDay: '',
  themeId,
  notes: '',
});

const toDay = (value: string) => (value ? Number(value) : null);

/** Validated form values → repository input. */
export function toNewCardInput(values: CardFormValues): NewCardInput {
  const expiry = parseExpiry(values.expiry);
  if (!expiry) throw new Error('Invalid expiry.');
  const issuer = values.issuer.trim();
  return {
    nickname: values.nickname.trim() || issuer,
    issuer,
    network: values.network,
    kind: values.kind,
    holderName: values.holderName.trim().toUpperCase(),
    pan: onlyDigits(values.number),
    cvv: values.cvv.trim() || null,
    // Typed PIN replaces, "remove" clears, empty keeps.
    pin: values.pin ? values.pin : values.removePin ? null : undefined,
    accountId: values.kind === 'debit' && values.accountId ? values.accountId : null,
    renewalMonth: values.renewalMonth ? Number(values.renewalMonth) : null,
    helpline: values.helpline.trim() || null,
    expMonth: expiry.month,
    expYear: expiry.year,
    creditLimit: values.creditLimit ? parseMoneyInput(values.creditLimit) : null,
    outstanding: values.outstanding ? parseMoneyInput(values.outstanding) : null,
    statementDay: toDay(values.statementDay),
    dueDay: toDay(values.dueDay),
    themeId: values.themeId,
    notes: values.notes.trim() || null,
    profileId: values.profileId,
  };
}
