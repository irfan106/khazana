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

/**
 * Passphrases made famous by comics, films and slogans — in every guess list, however
 * long. Compared after lower-casing and dropping separators.
 */
const FAMOUS = new Set([
  'correcthorsebatterystaple',
  'thequickbrownfoxjumpsoverthelazydog',
  'maytheforcebewithyou',
  'tobeornottobe',
  'hakunamatata',
  'opensesame',
  'letmeinplease',
  'iloveindia',
  'satyamevajayate',
  'vandemataram',
  'jaihind',
]);

/**
 * The part of a passphrase that adds anything: each word once (case aside), and a
 * string that only repeats a shorter one ("irfan1990irfan1990") as that shorter one.
 */
function uniqueContent(value: string): string {
  const seen = new Set<string>();
  const words = value
    .trim()
    .split(/\s+/)
    .filter((word) => {
      const key = word.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const joined = words.join(' ');
  const lower = joined.toLowerCase();
  for (let size = 1; size <= lower.length / 2; size++) {
    if (lower.length % size === 0 && lower.slice(0, size).repeat(lower.length / size) === lower) {
      return joined.slice(0, size);
    }
  }
  return joined;
}

/**
 * Mostly made of the owner's own names (from the vault: people, card / ID holders) —
 * the first thing anyone who knows them would try. Fewer than 6 other letters left.
 */
function isMostlyNames(value: string, names: readonly string[]): boolean {
  let rest = value.toLowerCase().replace(/[^a-z]/g, '');
  if (!rest) return false;
  for (const name of names) {
    for (const token of name.toLowerCase().split(/[^a-z]+/)) {
      if (token.length >= 3) rest = rest.split(token).join('');
    }
  }
  return rest.length < 6;
}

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
 * variety — both judged on the unique content, so repeating a word adds nothing.
 * 12+ characters with upper and lower case, a digit and a symbol count as "Good".
 * Common or famous phrases, keyboard or alphabet runs, digits only (dates, phone
 * numbers), very few distinct characters and the owner's own `names` are always weak.
 */
export function passphraseStrength(
  value: string,
  minLength = 8,
  names: readonly string[] = [],
): PassphraseStrength {
  if (value.length < minLength) return 0;
  const unique = uniqueContent(value);
  if (
    unique.length < minLength ||
    isCommon(unique) ||
    FAMOUS.has(normalise(value)) ||
    FAMOUS.has(normalise(unique)) ||
    isMostlyNames(value, names) ||
    runShare(unique) > 0.5 ||
    /^\d+$/.test(unique) ||
    new Set(normalise(unique)).size < 5
  ) {
    return 1;
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(unique)).length;
  const words = unique.split(/\s+/).length;
  let score = 0;
  if (unique.length >= 10) score += 1;
  if (unique.length >= 14) score += 1;
  if (unique.length >= 20 || words >= 4) score += 1;
  if (classes >= 3) score += 1;
  // A single word can reach "Good" too: 12+ characters using all four classes.
  if (unique.length >= 12 && classes === 4) score = Math.max(score, 3);
  if (/(.)\1{2,}/.test(unique) || runShare(unique) > 0) score -= 1;
  return Math.min(Math.max(score, 1), 4) as PassphraseStrength;
}

/** True when `value` may protect a backup (see MIN_BACKUP_STRENGTH). */
export const isStrongBackupPassphrase = (
  value: string,
  minLength = 8,
  names: readonly string[] = [],
) => passphraseStrength(value, minLength, names) >= MIN_BACKUP_STRENGTH;

/** Name parts the owner's passphrase shouldn't be built from (people, card / ID holders). */
export function vaultNames(
  ...groups: readonly (readonly { name?: string | null; holderName?: string | null }[])[]
): string[] {
  const names = new Set<string>();
  for (const group of groups) {
    for (const item of group) {
      for (const value of [item.name, item.holderName]) {
        if (value && value.trim()) names.add(value.trim());
      }
    }
  }
  return [...names];
}
