/** Formats raw input as "MM/YY" while typing ("4" → "04", "123" → "12/3", "1232" → "12/32"). */
export function formatExpiryInput(input: string): string {
  let digits = input.replace(/\D/g, '').slice(0, 4);
  // A first digit above 1 can only be a single-digit month: "4" → "04".
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  // Slash appears with the 3rd digit, so backspace never fights an auto-inserted "/".
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export interface Expiry {
  month: number;
  /** Four-digit year. */
  year: number;
}

/** Parses "MM/YY" or "MM/YYYY". Returns null for malformed or impossible values. */
export function parseExpiry(value: string): Expiry | null {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{2}|\d{4})\s*$/.exec(value);
  if (!match) return null;
  const month = Number(match[1]);
  const rawYear = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const year = match[2]!.length === 2 ? 2000 + rawYear : rawYear;
  return { month, year };
}

export function formatExpiry({ month, year }: Expiry): string {
  return `${String(month).padStart(2, '0')}/${String(year % 100).padStart(2, '0')}`;
}

/** Cards are valid through the last day of their expiry month. */
export function isExpired({ month, year }: Expiry, now = new Date()): boolean {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year < currentYear || (year === currentYear && month < currentMonth);
}

/** Whole months until expiry (0 = expires this month, negative = expired). */
export function monthsUntilExpiry({ month, year }: Expiry, now = new Date()): number {
  return (year - now.getFullYear()) * 12 + (month - (now.getMonth() + 1));
}
