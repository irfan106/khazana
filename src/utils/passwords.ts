import type { LoginCategory } from '@/interfaces';

import { passphraseStrength, type PassphraseStrength } from './passphrase';

export interface PasswordOptions {
  length: number;
  digits: boolean;
  symbols: boolean;
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 20,
  digits: true,
  symbols: true,
};

export const PASSWORD_LENGTHS = [12, 16, 20, 24, 32] as const;

// Look-alikes (0/O, 1/l/I) left out so a password can be read off the screen.
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*-_=+?';

/**
 * Builds a password from `random` (a CSPRNG in the app, a fixed source in tests).
 * Every chosen class appears at least once; picks use rejection sampling so no
 * character is likelier than another.
 */
export function buildPassword(
  options: PasswordOptions,
  random: (count: number) => Uint8Array,
): string {
  const classes = [LOWER, UPPER];
  if (options.digits) classes.push(DIGITS);
  if (options.symbols) classes.push(SYMBOLS);
  const all = classes.join('');
  const length = Math.max(options.length, classes.length);

  const pick = (alphabet: string): string => {
    // Largest multiple of the alphabet size that fits in a byte.
    const limit = 256 - (256 % alphabet.length);
    for (;;) {
      for (const byte of random(16)) {
        if (byte < limit) return alphabet[byte % alphabet.length]!;
      }
    }
  };

  const chars = classes.map(pick);
  while (chars.length < length) chars.push(pick(all));

  // Fisher–Yates, so the guaranteed characters aren't always first.
  for (let i = chars.length - 1; i > 0; i--) {
    let j = 0;
    const limit = 256 - (256 % (i + 1));
    for (;;) {
      const byte = random(1)[0]!;
      if (byte < limit) {
        j = byte % (i + 1);
        break;
      }
    }
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

/** 0 too short … 4 strong. Passwords count as too short under 8 characters. */
export const passwordStrength = (password: string): PassphraseStrength =>
  passphraseStrength(password, 8);

/** "https://www.netflix.com/login" → "netflix.com". Null when it isn't a web address. */
export function hostOf(url: string | null | undefined): string | null {
  const value = url?.trim();
  if (!value) return null;
  const match = /^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/?#\s:@]+\.[^/?#\s:@]+)/i.exec(value);
  return match ? match[1]!.toLowerCase().replace(/^www\./, '') : null;
}

/** A tappable address, adding https:// when the user typed a bare domain. */
export function webAddress(url: string | null | undefined): string | null {
  const value = url?.trim();
  if (!value || !hostOf(value)) return null;
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

export const LOGIN_CATEGORY_LABELS: Record<LoginCategory, string> = {
  banking: 'Banking',
  email: 'Email',
  social: 'Social',
  shopping: 'Shopping',
  work: 'Work',
  other: 'Other',
};

const YEAR_MS = 365 * 86_400_000;

/** Password not changed in over a year. */
export const isPasswordOld = (changedAt: string, now = new Date()) =>
  now.getTime() - new Date(changedAt).getTime() > YEAR_MS;
