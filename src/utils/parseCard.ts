import { BANKS } from '@/constants/banks';
import { designForCatalogCard, findCatalogCard } from '@/constants/cardDesigns';
import type { CardNetwork } from '@/interfaces';

import { detectNetwork, isValidLengthFor } from './cardNetwork';
import { isValidLuhn } from './luhn';

/**
 * Turns OCR text lines from a photo of a card into form prefill (PLAN §8.8).
 * Everything here is a guess: the user always reviews before saving.
 */
export interface ParsedCard {
  /** Digits only, Luhn-valid. */
  number: string | null;
  network: CardNetwork | null;
  /** "MM/YY" */
  expiry: string | null;
  holderName: string | null;
  issuer: string | null;
  /** A recognised card (printed name like "Millennia"): its name and look, if we have one. */
  product: { name: string; designId: string | null } | null;
}

/** Letters OCR commonly reads in place of digits on embossed / printed numbers. */
const DIGIT_LOOKALIKES: Record<string, string> = {
  O: '0',
  o: '0',
  D: '0',
  Q: '0',
  I: '1',
  l: '1',
  '|': '1',
  i: '1',
  Z: '2',
  S: '5',
  s: '5',
  B: '8',
  G: '6',
  b: '6',
  T: '7',
};

const isLookalikeToken = (token: string) =>
  token.length > 0 && [...token].every((char) => /[\d/.-]/.test(char) || char in DIGIT_LOOKALIKES);

/**
 * Fixes look-alikes in number-like tokens ("41l1" → "4111", "1l/3O" → "11/30").
 * A token of look-alikes only ("OOOO") is converted when the line also has real digits.
 */
function normaliseDigits(line: string): string {
  const lineHasDigits = /\d/.test(line);
  return line
    .split(/(\s+)/)
    .map((token) => {
      if (!isLookalikeToken(token)) return token;
      const hasDigit = /\d/.test(token);
      if (!hasDigit && !(lineHasDigits && token.length >= 4 && token.length <= 6)) return token;
      return [...token].map((char) => DIGIT_LOOKALIKES[char] ?? char).join('');
    })
    .join('');
}

/** A real card number: known network, a valid length for it, and a passing Luhn check. */
function isPlausibleNumber(digits: string): boolean {
  const network = detectNetwork(digits);
  return network !== 'other' && isValidLengthFor(network, digits) && isValidLuhn(digits);
}

/** At most this many stray digits OCR glued onto either end of the number. */
const MAX_TRIM = 2;

/** Card number: a 13–19 digit run (spaces / dashes allowed) that looks like a real card. */
function findNumber(lines: string[]): { number: string; lineIndex: number } | null {
  const candidates: { number: string; lineIndex: number }[] = [];
  const consider = (text: string, lineIndex: number) => {
    for (const match of normaliseDigits(text).matchAll(/\d(?:[ -]?\d){12,22}/g)) {
      const digits = match[0].replace(/\D/g, '');
      for (let start = 0; start <= MAX_TRIM; start++) {
        for (let end = digits.length; digits.length - end + start <= MAX_TRIM; end--) {
          const slice = digits.slice(start, end);
          if (slice.length >= 13 && slice.length <= 19 && isPlausibleNumber(slice)) {
            candidates.push({ number: slice, lineIndex });
          }
        }
      }
    }
  };

  lines.forEach((line, index) => consider(line, index));
  // Numbers split across two OCR lines ("4111 1111" / "1111 1111").
  for (let index = 0; index < lines.length - 1; index++) {
    consider(`${lines[index]} ${lines[index + 1]}`, index);
  }

  if (candidates.length === 0) return null;
  // Prefer untrimmed, longer matches.
  candidates.sort((a, b) => b.number.length - a.number.length);
  return candidates[0]!;
}

/** Expiry: the latest plausible MM/YY (cards often also print a "valid from" date). */
function findExpiry(lines: string[], now: Date): string | null {
  const thisYear = now.getFullYear();
  let best: { month: number; year: number } | null = null;
  for (const line of lines) {
    for (const match of normaliseDigits(line).matchAll(
      /(?<!\d)(0[1-9]|1[0-2])\s?[/\-.]\s?(\d{4}|\d{2})(?!\d)/g,
    )) {
      const month = Number(match[1]);
      const year = match[2]!.length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
      if (year < thisYear - 1 || year > thisYear + 20) continue;
      if (!best || year > best.year || (year === best.year && month > best.month)) {
        best = { month, year };
      }
    }
  }
  return best
    ? `${String(best.month).padStart(2, '0')}/${String(best.year % 100).padStart(2, '0')}`
    : null;
}

/** Words printed on cards that are never part of the holder's name. */
const NOT_NAME_WORDS = new Set([
  'VALID',
  'THRU',
  'THROUGH',
  'FROM',
  'UPTO',
  'UP',
  'TO',
  'MONTH',
  'YEAR',
  'EXPIRY',
  'EXP',
  'EXPIRES',
  'GOOD',
  'MEMBER',
  'SINCE',
  'DEBIT',
  'CREDIT',
  'CARD',
  'BANK',
  'PLATINUM',
  'GOLD',
  'SILVER',
  'TITANIUM',
  'SIGNATURE',
  'WORLD',
  'ELITE',
  'REWARDS',
  'INFINITE',
  'CLASSIC',
  'SELECT',
  'PRIME',
  'VISA',
  'MASTERCARD',
  'RUPAY',
  'AMEX',
  'AMERICAN',
  'EXPRESS',
  'MAESTRO',
  'DINERS',
  'CLUB',
  'DISCOVER',
  'JCB',
  'ELECTRONIC',
  'USE',
  'ONLY',
  'INTERNATIONAL',
  'DOMESTIC',
  'BUSINESS',
  'CORPORATE',
  'AUTHORISED',
  'AUTHORIZED',
  'NOT',
  'TRANSFERABLE',
  'CONTACTLESS',
  'PAY',
  'MONEY',
  'CUSTOMER',
  'CARE',
  'LIMITED',
  'LTD',
  'INDIA',
  'MILLENNIA',
  'REGALIA',
  'CORAL',
  'RUBYX',
  'SAPPHIRO',
  'MAGNUS',
  'ACE',
  'FLIPKART',
  'AMAZON',
  'SBI',
  'HDFC',
  'ICICI',
  'AXIS',
  'KOTAK',
  'IDFC',
  'FIRST',
  'YES',
  'RBL',
  'HSBC',
  'CITI',
  'STANDARD',
  'CHARTERED',
  'INDUSIND',
  'FEDERAL',
]);

function findHolderName(lines: string[], numberLine: number): string | null {
  const candidates = lines
    .map((raw, index) => ({ text: raw.trim().replace(/\s+/g, ' '), index }))
    .filter(({ text }) => {
      if (!/^[A-Za-z][A-Za-z .'-]{3,30}$/.test(text)) return false;
      // Embossed names are upper case.
      if (text !== text.toUpperCase()) return false;
      const words = text.replace(/[.'-]/g, ' ').split(' ').filter(Boolean);
      if (words.length < 2 || words.length > 4) return false;
      return words.every((word) => !NOT_NAME_WORDS.has(word));
    });
  if (candidates.length === 0) return null;
  // The name is usually printed below the number.
  const below = candidates.filter(({ index }) => index > numberLine);
  return (below[0] ?? candidates[candidates.length - 1]!).text;
}

/** Matches a known issuer from the printed text (bank logos often OCR as words). */
function findIssuer(lines: string[]): string | null {
  const text = ` ${lines
    .join(' ')
    .toUpperCase()
    .replace(/[^A-Z ]/g, ' ')} `;
  for (const bank of BANKS) {
    const key = bank.name
      .toUpperCase()
      .replace(/ BANK$/, '')
      .replace(/[^A-Z ]/g, ' ')
      .trim();
    if (key.length >= 3 && text.includes(` ${key} `)) return bank.name;
  }
  if (/ SBI /.test(text)) return 'State Bank of India';
  return null;
}

export function parseCard(lines: string[], now = new Date()): ParsedCard {
  const cleaned = lines.map((line) => line.trim()).filter(Boolean);
  const found = findNumber(cleaned);
  const issuer = findIssuer(cleaned);
  const card = issuer ? findCatalogCard(issuer, cleaned.join(' ')) : null;
  return {
    number: found?.number ?? null,
    network: found ? detectNetwork(found.number) : null,
    expiry: findExpiry(cleaned, now),
    holderName: findHolderName(cleaned, found?.lineIndex ?? -1),
    issuer,
    product: card ? { name: card.name, designId: designForCatalogCard(card.id)?.id ?? null } : null,
  };
}

/** True when the scan found enough to be worth prefilling. */
export const hasUsefulScan = (parsed: ParsedCard) => parsed.number != null;
