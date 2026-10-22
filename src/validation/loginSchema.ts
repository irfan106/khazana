import { z } from 'zod';

import type { LoginCategory, NewLoginInput } from '@/interfaces';
import { hostOf } from '@/utils/passwords';

export const LOGIN_CATEGORIES = [
  'banking',
  'email',
  'social',
  'shopping',
  'work',
  'other',
] as const satisfies readonly LoginCategory[];

/** Raw form values. `toLoginInput` converts them for storage. */
export const loginFormSchema = z.object({
  title: z.string().trim().min(1, 'Name the site or app, e.g. Netflix.').max(40),
  url: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === '' || hostOf(value) != null, {
      message: 'Use a web address like netflix.com.',
    }),
  username: z.string().trim().max(100),
  password: z.string().min(1, 'Enter the password or generate one.').max(256),
  category: z.enum(LOGIN_CATEGORIES),
  notes: z.string().trim().max(1000),
  /** Whose this is (profile id). */
  profileId: z.string().min(1),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const emptyLoginForm = (profileId = 'me'): LoginFormValues => ({
  profileId,
  title: '',
  url: '',
  username: '',
  password: '',
  category: 'other',
  notes: '',
});

/** Validated form values → repository input. The password is kept exactly as typed. */
export function toLoginInput(values: LoginFormValues): NewLoginInput {
  return {
    title: values.title.trim(),
    url: values.url.trim() || null,
    username: values.username.trim() || null,
    password: values.password,
    category: values.category,
    notes: values.notes.trim() || null,
    profileId: values.profileId,
  };
}

/** Guesses a category from the site name for new logins. */
export function guessCategory(title: string): LoginCategory | null {
  const value = title.toLowerCase();
  if (/bank|hdfc|icici|sbi|axis|kotak|upi|paytm|phonepe|gpay|zerodha|groww/.test(value))
    return 'banking';
  if (/mail|outlook|proton/.test(value)) return 'email';
  if (/instagram|facebook|twitter|x\.com|linkedin|snapchat|reddit|whatsapp/.test(value))
    return 'social';
  if (/amazon|flipkart|myntra|swiggy|zomato|ajio|nykaa|meesho|blinkit|zepto/.test(value))
    return 'shopping';
  if (/slack|jira|github|gitlab|office|teams|zoom|notion/.test(value)) return 'work';
  return null;
}
