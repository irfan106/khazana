export type PassphraseStrength = 0 | 1 | 2 | 3 | 4;

export const STRENGTH_LABELS: Record<PassphraseStrength, string> = {
  0: 'Too short',
  1: 'Weak',
  2: 'Fair',
  3: 'Good',
  4: 'Strong',
};

/**
 * Rough strength estimate for backup passphrases: length matters most, then
 * variety. Repeated characters and obvious sequences are penalised.
 */
export function passphraseStrength(value: string, minLength = 8): PassphraseStrength {
  if (value.length < minLength) return 0;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  const words = value.trim().split(/\s+/).length;
  let score = 0;
  if (value.length >= 10) score += 1;
  if (value.length >= 14) score += 1;
  if (value.length >= 20 || words >= 4) score += 1;
  if (classes >= 3) score += 1;
  if (/(.)\1{2,}/.test(value) || /^(?:0123|1234|abcd|qwer|pass)/i.test(value)) score -= 1;
  return Math.min(Math.max(score, 1), 4) as PassphraseStrength;
}
