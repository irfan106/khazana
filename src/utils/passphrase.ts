export type PassphraseStrength = 0 | 1 | 2 | 3 | 4;

export const STRENGTH_LABELS: Record<PassphraseStrength, string> = {
  0: 'Too short',
  1: 'Weak',
  2: 'Fair',
  3: 'Good',
  4: 'Strong',
};

/**
 * Backups are meant to live in Drive or email, where a thief can guess offline with no
 * limit — so a backup passphrase has to reach "Good".
 */
export const MIN_BACKUP_STRENGTH: PassphraseStrength = 3;

/** Passwords people pick most, compared after lower-casing and dropping separators. */
const COMMON = new Set([
  'password',
  'passw0rd',
  'p@ssword',
  'p@ssw0rd',
  'welcome',
  'letmein',
  'iloveyou',
  'admin',
  'administrator',
  'qwerty',
  'qwertyuiop',
  'asdfgh',
  'asdfghjkl',
  'zxcvbnm',
  'monkey',
  'dragon',
  'football',
  'cricket',
  'baseball',
  'sunshine',
  'princess',
  'master',
  'secret',
  'superman',
  'batman',
  'trustno1',
  'abc123',
  'india',
  'bharat',
  'krishna',
  'ganesh',
  'sairam',
  'omsairam',
  'jaishriram',
  'vaultlet',
  'backup',
  'changeme',
  'default',
  'login',
  'whatever',
  'freedom',
  'computer',
  'internet',
  'samsung',
  'iphone',
  'google',
]);

/** Rows people slide along: keyboards, the alphabet, digits — both directions. */
const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const RUN_TEXT = [...RUNS, ...RUNS.map((run) => [...run].reverse().join(''))];
const MIN_RUN = 4;

const normalise = (value: string) => value.toLowerCase().replace(/[\s\-_.]+/g, '');

function isCommon(value: string): boolean {
  const plain = normalise(value);
  // "Password@123", "india2024!" — a common word with digits / symbols around it.
  const core = plain.replace(/^[^a-z]+|[^a-z]+$/g, '');
  return COMMON.has(plain) || (core.length > 0 && COMMON.has(core));
}

/** Share of characters that sit in a keyboard / alphabet / digit run of 4 or more. */
function runShare(value: string): number {
  const plain = normalise(value);
  const covered = new Array<boolean>(plain.length).fill(false);
  for (let start = 0; start + MIN_RUN <= plain.length; start++) {
    let end = start + MIN_RUN;
    if (!RUN_TEXT.some((run) => run.includes(plain.slice(start, end)))) continue;
    while (
      end < plain.length &&
      RUN_TEXT.some((run) => run.includes(plain.slice(start, end + 1)))
    ) {
      end++;
    }
    for (let i = start; i < end; i++) covered[i] = true;
  }
  return plain.length === 0 ? 0 : covered.filter(Boolean).length / plain.length;
}

/**
 * Rough strength estimate for passphrases and passwords: length matters most, then
 * variety. Common passwords, keyboard or alphabet runs, digits only (dates, phone
 * numbers) and very few distinct characters are always weak.
 */
export function passphraseStrength(value: string, minLength = 8): PassphraseStrength {
  if (value.length < minLength) return 0;
  if (
    isCommon(value) ||
    runShare(value) > 0.5 ||
    /^\d+$/.test(value) ||
    new Set(normalise(value)).size < 5
  ) {
    return 1;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  const words = value.trim().split(/\s+/).length;
  let score = 0;
  if (value.length >= 10) score += 1;
  if (value.length >= 14) score += 1;
  if (value.length >= 20 || words >= 4) score += 1;
  if (classes >= 3) score += 1;
  if (/(.)\1{2,}/.test(value) || runShare(value) > 0) score -= 1;
  return Math.min(Math.max(score, 1), 4) as PassphraseStrength;
}

/** True when `value` may protect a backup (see MIN_BACKUP_STRENGTH). */
export const isStrongBackupPassphrase = (value: string, minLength = 8) =>
  passphraseStrength(value, minLength) >= MIN_BACKUP_STRENGTH;
