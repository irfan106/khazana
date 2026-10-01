import type { CurrencyCode, MinorUnits } from '@/interfaces';

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: CurrencyCode, fractionDigits: number): Intl.NumberFormat {
  const key = `${currency}:${fractionDigits}`;
  let instance = formatters.get(key);
  if (!instance) {
    instance = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    formatters.set(key, instance);
  }
  return instance;
}

/** 1234567_89 paise → "₹12,34,567.89" (Indian grouping). Whole amounts drop decimals. */
export function formatMoney(minor: MinorUnits, currency: CurrencyCode = 'INR'): string {
  const whole = minor % 100 === 0;
  return formatter(currency, whole ? 0 : 2).format(minor / 100);
}

/** Compact form for tight spaces: ₹1.2L, ₹3.4Cr, ₹45K. */
export function formatMoneyCompact(minor: MinorUnits): string {
  const rupees = minor / 100;
  const trim = (value: number) => String(Number(value.toFixed(1)));
  if (rupees >= 1_00_00_000) return `₹${trim(rupees / 1_00_00_000)}Cr`;
  if (rupees >= 1_00_000) return `₹${trim(rupees / 1_00_000)}L`;
  if (rupees >= 1_000) return `₹${trim(rupees / 1_000)}K`;
  return `₹${Math.round(rupees)}`;
}

/** "1,23,456.7" → 12345670 paise. Returns null for empty / invalid input. */
export function parseMoneyInput(value: string): MinorUnits | null {
  const clean = value.replace(/[^\d.]/g, '');
  if (!clean || clean === '.') return null;
  const [whole = '0', fraction = ''] = clean.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
  return Number.isFinite(paise) ? paise : null;
}

/** Live input formatting with Indian grouping: "1234567" → "12,34,567". */
export function formatMoneyInput(value: string): string {
  const clean = value.replace(/[^\d.]/g, '');
  const [whole = '', ...rest] = clean.split('.');
  const fraction = rest.length ? `.${rest.join('').slice(0, 2)}` : '';
  const trimmed = whole.replace(/^0+(?=\d)/, '');
  if (!trimmed) return fraction ? `0${fraction}` : '';
  const last3 = trimmed.slice(-3);
  const head = trimmed.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${head ? `${head},` : ''}${last3}${fraction}`;
}

/** Minor units → plain input string ("12,34,567" or "12,34,567.5"). */
export function minorToInput(minor: MinorUnits | null | undefined): string {
  if (minor == null) return '';
  const rupees = Math.floor(minor / 100);
  const paise = minor % 100;
  return formatMoneyInput(paise ? `${rupees}.${String(paise).padStart(2, '0')}` : String(rupees));
}
