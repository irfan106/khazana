import type { ISODate } from '@/interfaces';

/** Formats raw input as "DD/MM/YYYY" while typing. */
export function formatDateInput(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** "DD/MM/YYYY" → "YYYY-MM-DD". Null for malformed or impossible dates (31/02, 00/05…). */
export function parseDisplayDate(value: string): ISODate | null {
  const match = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1) return null;
  if (day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** "YYYY-MM-DD" → "DD/MM/YYYY" (form input format). */
export function toDisplayDate(iso: ISODate | null | undefined): string {
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return year && month && day ? `${day}/${month}/${year}` : '';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2031-04-30" → "30 Apr 2031". */
export function formatLongDate(iso: ISODate): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Whole days from `now` (local midnight) until `iso`; negative once passed. */
export function daysUntil(iso: ISODate, now = new Date()): number {
  const [year, month, day] = iso.split('-').map(Number);
  const target = Date.UTC(year!, month! - 1, day!);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}

export type ExpiryStatus = 'expired' | 'soon' | 'valid';

/** "soon" = within `soonDays` (60 by default, matching Home's "Expiring soon"). */
export function expiryStatus(iso: ISODate, now = new Date(), soonDays = 60): ExpiryStatus {
  const days = daysUntil(iso, now);
  if (days < 0) return 'expired';
  return days <= soonDays ? 'soon' : 'valid';
}
