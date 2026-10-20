import type { CardNetwork } from '@/interfaces';

interface NetworkRule {
  network: CardNetwork;
  /** Inclusive prefix ranges, compared on the first `length` digits. */
  ranges: [from: number, to: number][];
  /** Valid total lengths. */
  lengths: number[];
  /** Digit grouping for display. */
  groups: number[];
  cvvLength: number;
}

/**
 * Ordered most-specific first. Ambiguous prefixes (e.g. 65 — RuPay vs Discover,
 * 60 — RuPay vs Discover 6011) resolve to RuPay because Vaultlet is India-first;
 * the user can always override the network.
 */
const RULES: NetworkRule[] = [
  {
    network: 'amex',
    ranges: [
      [34, 34],
      [37, 37],
    ],
    lengths: [15],
    groups: [4, 6, 5],
    cvvLength: 4,
  },
  {
    network: 'discover',
    ranges: [
      [6011, 6011],
      [644, 649],
    ],
    lengths: [16, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3,
  },
  {
    network: 'rupay',
    ranges: [
      [508, 508],
      [60, 60],
      [65, 65],
      [81, 82],
      [353, 353],
      [356, 356],
    ],
    lengths: [16],
    groups: [4, 4, 4, 4],
    cvvLength: 3,
  },
  {
    network: 'mastercard',
    ranges: [
      [51, 55],
      [2221, 2720],
    ],
    lengths: [16],
    groups: [4, 4, 4, 4],
    cvvLength: 3,
  },
  {
    network: 'visa',
    ranges: [[4, 4]],
    lengths: [13, 16, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3,
  },
  {
    network: 'diners',
    ranges: [
      [300, 305],
      [36, 36],
      [38, 39],
    ],
    lengths: [14, 16],
    groups: [4, 6, 4],
    cvvLength: 3,
  },
  {
    network: 'jcb',
    ranges: [[3528, 3589]],
    lengths: [16, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3,
  },
  {
    network: 'maestro',
    ranges: [
      [50, 50],
      [56, 58],
      [63, 63],
      [67, 67],
    ],
    lengths: [12, 13, 14, 15, 16, 17, 18, 19],
    groups: [4, 4, 4, 4, 3],
    cvvLength: 3,
  },
];

const FALLBACK: Omit<NetworkRule, 'ranges'> = {
  network: 'other',
  lengths: [12, 13, 14, 15, 16, 17, 18, 19],
  groups: [4, 4, 4, 4, 3],
  cvvLength: 3,
};

function matches(digits: string, [from, to]: [number, number]): boolean {
  const length = String(from).length;
  if (digits.length < length) {
    // Partial input: does the typed prefix fit inside the range?
    const prefix = Number(digits);
    const scale = 10 ** (length - digits.length);
    return prefix >= Math.floor(from / scale) && prefix <= Math.floor(to / scale);
  }
  const head = Number(digits.slice(0, length));
  return head >= from && head <= to;
}

function ruleFor(digits: string): Omit<NetworkRule, 'ranges'> {
  if (!digits) return FALLBACK;
  return RULES.find((rule) => rule.ranges.some((range) => matches(digits, range))) ?? FALLBACK;
}

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

/** Best-guess network from (possibly partial) card number input. */
export function detectNetwork(input: string): CardNetwork {
  const digits = onlyDigits(input);
  // A single "3", "5" or "6" is too ambiguous to commit to.
  if (digits.length < 2 && digits !== '4') return 'other';
  return ruleFor(digits).network;
}

export function maxLengthFor(network: CardNetwork): number {
  const rule = RULES.find((r) => r.network === network) ?? FALLBACK;
  return Math.max(...rule.lengths);
}

export function isValidLengthFor(network: CardNetwork, digits: string): boolean {
  const rule = RULES.find((r) => r.network === network) ?? FALLBACK;
  return rule.lengths.includes(digits.length);
}

export function cvvLengthFor(network: CardNetwork): number {
  return (RULES.find((r) => r.network === network) ?? FALLBACK).cvvLength;
}

/** Groups digits for display/input: "4111111111111111" → "4111 1111 1111 1111". */
export function formatCardNumber(
  input: string,
  network: CardNetwork = detectNetwork(input),
): string {
  const rule = RULES.find((r) => r.network === network) ?? FALLBACK;
  const digits = onlyDigits(input).slice(0, Math.max(...rule.lengths));
  const parts: string[] = [];
  let cursor = 0;
  for (const size of rule.groups) {
    if (cursor >= digits.length) break;
    parts.push(digits.slice(cursor, cursor + size));
    cursor += size;
  }
  if (cursor < digits.length) parts.push(digits.slice(cursor));
  return parts.join(' ');
}

/** "•••• •••• •••• 1111" in the network's grouping. */
export function maskCardNumber(last4: string, network: CardNetwork): string {
  const rule = RULES.find((r) => r.network === network) ?? FALLBACK;
  const total = network === 'amex' ? 15 : 16;
  const masked = '•'.repeat(total - last4.length) + last4;
  const parts: string[] = [];
  let cursor = 0;
  for (const size of rule.groups) {
    if (cursor >= masked.length) break;
    parts.push(masked.slice(cursor, cursor + size));
    cursor += size;
  }
  return parts.join(' ');
}

export const NETWORK_LABELS: Record<CardNetwork, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  rupay: 'RuPay',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  maestro: 'Maestro',
  other: 'Card',
};
