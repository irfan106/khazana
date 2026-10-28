import { zlibSync } from 'fflate';

import { BANKS } from '@/constants/banks';
import { documentTypeSpec } from '@/constants/documentTypes';
import type {
  BenefitCategory,
  CardKind,
  CardNetwork,
  DocumentFileRole,
  DocumentType,
} from '@/interfaces';
import { verhoeffCheckDigit } from '@/utils/verhoeff';
import { accountFormSchema, emptyAccountForm, toAccountInput } from '@/validation/accountSchema';
import { cardFormSchema, toNewCardInput } from '@/validation/cardSchema';
import { loginFormSchema, toLoginInput } from '@/validation/loginSchema';
import {
  documentFormSchema,
  emptyDocumentForm,
  toNewDocumentInput,
} from '@/validation/documentSchema';

import { bytesToBase64, randomBytes } from '../crypto';
import { type CaptureSource, attachDocumentFiles, removeDocument } from '../documents';
import { repositories } from '../repositories';
import { writeTempFile } from '../storage/tempFiles';

/**
 * Dev-only performance data: realistic, valid cards and documents covering many
 * combinations (networks, kinds, expiries, limits, attachments, long text).
 * Everything created here is tagged in `notes` so it can be removed again.
 */
export const TEST_DATA_MARK = 'Vaultlet test data';

export interface SeedProgress {
  done: number;
  total: number;
  /** What `done` / `total` count, when not items (e.g. 'MB'). */
  unit?: string;
}

export interface SeedCounts {
  accounts: number;
  logins: number;
  cards: number;
  documents: number;
  files: number;
}

function assertDev() {
  if (!__DEV__) throw new Error('Test data is only available in development builds.');
}

/** Small deterministic PRNG so every run produces the same spread. */
function prng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Random = ReturnType<typeof prng>;
const pick = <T>(random: Random, list: readonly T[]): T =>
  list[Math.floor(random() * list.length)]!;
const digits = (random: Random, count: number) =>
  Array.from({ length: count }, () => Math.floor(random() * 10)).join('');
const letters = (random: Random, count: number, alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') =>
  Array.from({ length: count }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');
const pad = (value: number) => String(value).padStart(2, '0');
const yield_ = () => new Promise((resolve) => setTimeout(resolve, 0));

// ---------------------------------------------------------------------------
// Cards

const NETWORK_SAMPLES: { network: CardNetwork; prefix: string; length: number }[] = [
  { network: 'visa', prefix: '4', length: 16 },
  { network: 'mastercard', prefix: '52', length: 16 },
  { network: 'rupay', prefix: '6522', length: 16 },
  { network: 'amex', prefix: '37', length: 15 },
  { network: 'mastercard', prefix: '2221', length: 16 },
  { network: 'visa', prefix: '4', length: 13 },
  { network: 'rupay', prefix: '8100', length: 16 },
  { network: 'diners', prefix: '36', length: 14 },
  { network: 'discover', prefix: '6011', length: 16 },
  { network: 'jcb', prefix: '3530', length: 16 },
  { network: 'maestro', prefix: '6799', length: 19 },
  { network: 'visa', prefix: '4', length: 19 },
];

function luhnComplete(partial: string): string {
  let sum = 0;
  for (let index = 0; index < partial.length; index++) {
    let digit = Number(partial[partial.length - 1 - index]);
    if (index % 2 === 0) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return partial + ((10 - (sum % 10)) % 10);
}

const KINDS: CardKind[] = ['credit', 'credit', 'debit', 'credit', 'prepaid', 'forex'];
const THEMES = [
  'frost',
  'midnight',
  'graphite',
  'aurora',
  'emerald',
  'sand',
  'rosegold',
  'obsidian',
];
const HOLDERS = [
  'A KUMAR',
  'PRIYA S NAIR',
  'MOHAMMED IRFAN',
  'R MENON',
  'ANANYA VENKATARAMAN KRISHNAMURTHY',
  'J',
  'SIDDHARTH RAJ MALHOTRA',
  '',
];
const NICKNAMES = ['', 'Travel', 'Groceries & fuel', 'Main card', 'Backup', 'Office expenses card'];
const EXTRA_NOTES = [
  '',
  'Lounge access 4/quarter.',
  'Annual fee waived above ₹3,00,000 spend. 5% cashback on online shopping, 1% elsewhere.',
];

function cardValues(index: number, random: Random, accountIds: string[]) {
  const sample = NETWORK_SAMPLES[index % NETWORK_SAMPLES.length]!;
  const pan = luhnComplete(
    sample.prefix + digits(random, sample.length - sample.prefix.length - 1),
  );
  const bank =
    index % 13 === 12
      ? 'Very Long Cooperative Bank Ltd'
      : sample.network === 'amex'
        ? 'American Express'
        : BANKS[index % BANKS.length]!.name;
  const kind = KINDS[index % KINDS.length]!;
  const isCredit = kind === 'credit';

  // Expiry spread: expired, this month, next month, then 1–9 years out.
  const now = new Date();
  const monthOffset = [-14, -1, 0, 1, 2, 6, 14, 30, 60, 108][index % 10]!;
  const expiry = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);

  const limits = ['', '25000', '150000', '500000', '1200000', '75000'];
  const limit = isCredit ? limits[index % limits.length]! : '';
  const usage = [0, 0.05, 0.32, 0.68, 0.95, 1][index % 6]!;
  const outstanding = limit && index % 4 !== 3 ? String(Math.round(Number(limit) * usage)) : '';
  const days = ['', '1', '5', '12', '18', '25', '28', '31'];
  const cvvLength = sample.network === 'amex' ? 4 : 3;

  return {
    number: pan,
    network: sample.network,
    expiry: `${pad(expiry.getMonth() + 1)}/${String(expiry.getFullYear()).slice(-2)}`,
    holderName: HOLDERS[index % HOLDERS.length]!,
    cvv: index % 5 === 4 ? '' : digits(random, cvvLength),
    pin: index % 3 === 0 ? '' : digits(random, 4),
    removePin: false,
    renewalMonth: isCredit && index % 3 !== 2 ? String(1 + (index % 12)) : '',
    helpline: index % 17 === 16 ? '1800 000 1234' : '',
    accountId:
      kind === 'debit' && accountIds.length > 0 ? accountIds[index % accountIds.length]! : '',
    issuer: bank,
    nickname: NICKNAMES[index % NICKNAMES.length]!,
    kind,
    creditLimit: limit,
    outstanding,
    statementDay: isCredit ? days[index % days.length]! : '',
    dueDay: isCredit ? days[(index + 3) % days.length]! : '',
    themeId: THEMES[index % THEMES.length]!,
    notes: [TEST_DATA_MARK, EXTRA_NOTES[index % EXTRA_NOTES.length]].filter(Boolean).join('\n'),
    profileId: 'me',
  };
}

// ---------------------------------------------------------------------------
// Bank accounts

const ACCOUNT_SEEDS = [
  { bank: 'HDFC Bank', ifsc: 'HDFC0001234', type: 'salary', nickname: 'Salary account' },
  { bank: 'State Bank of India', ifsc: 'SBIN0004567', type: 'savings', nickname: '' },
  { bank: 'ICICI Bank', ifsc: 'ICIC0000789', type: 'savings', nickname: 'Joint with Mom' },
  { bank: 'Axis Bank', ifsc: '', type: 'current', nickname: 'Business' },
  { bank: 'Kotak Mahindra Bank', ifsc: 'KKBK0000958', type: 'nre', nickname: '' },
  { bank: 'Very Long Cooperative Bank Ltd', ifsc: '', type: 'other', nickname: '' },
] as const;

function accountValues(index: number, random: Random) {
  const seed = ACCOUNT_SEEDS[index % ACCOUNT_SEEDS.length]!;
  const full = index % 2 === 0;
  return {
    ...emptyAccountForm(),
    bank: seed.bank,
    nickname: seed.nickname,
    holderName: HOLDERS[index % HOLDERS.length]!,
    accountType: seed.type,
    accountNumber: digits(random, 10 + (index % 5) * 2),
    ifsc: seed.ifsc,
    branch: full ? 'Koramangala' : '',
    upiId: full ? `seed${index}@ok${seed.bank.split(' ')[0]!.toLowerCase()}` : '',
    customerId: full ? digits(random, 8) : '',
    netBankingId: index % 3 === 0 ? `user${digits(random, 4)}` : '',
    mpin: index % 3 === 2 ? '' : digits(random, index % 2 ? 4 : 6),
    upiPin: index % 2 === 0 ? digits(random, 6) : '',
    notes: TEST_DATA_MARK,
    profileId: 'me',
  };
}

// ---------------------------------------------------------------------------
// Benefits

const BENEFIT_SEEDS: {
  category: BenefitCategory;
  merchant?: string;
  rewardRate?: number;
  description: string;
}[][] = [
  [
    { category: 'online', merchant: 'Flipkart', rewardRate: 5, description: '5% cashback' },
    { category: 'dining', rewardRate: 4, description: '4% back on Swiggy and Zomato' },
  ],
  [
    { category: 'travel', rewardRate: 6.5, description: '10X points on flights and hotels' },
    { category: 'lounge', description: '8 domestic lounge visits a year' },
  ],
  [
    {
      category: 'online',
      merchant: 'Amazon',
      rewardRate: 5,
      description: '5% back for Prime members',
    },
    { category: 'other', rewardRate: 1, description: '1% back on everything else' },
  ],
  [{ category: 'fuel', rewardRate: 1, description: '1% fuel surcharge waiver' }],
  [
    { category: 'upi', rewardRate: 1.5, description: '1.5% back on RuPay UPI spends' },
    { category: 'groceries', rewardRate: 2, description: '2% on BigBasket and Blinkit' },
  ],
  [{ category: 'entertainment', rewardRate: 10, description: 'Buy 1 get 1 movie tickets' }],
];

// ---------------------------------------------------------------------------
// Logins

const LOGIN_SEEDS = [
  { title: 'Netflix', url: 'netflix.com', username: 'irfan@example.com', category: 'other' },
  { title: 'Gmail', url: 'mail.google.com', username: 'irfan@example.com', category: 'email' },
  {
    title: 'HDFC NetBanking',
    url: 'netbanking.hdfcbank.com',
    username: '87654321',
    category: 'banking',
  },
  {
    title: 'Amazon',
    url: 'https://www.amazon.in',
    username: '+91 98765 43210',
    category: 'shopping',
  },
  { title: 'Instagram', url: 'instagram.com', username: '@irfan', category: 'social' },
  { title: 'Office VPN', url: '', username: 'mirfan', category: 'work' },
  { title: 'Swiggy', url: 'swiggy.com', username: '', category: 'shopping' },
  { title: 'Wi-Fi at home', url: '', username: '', category: 'other' },
  { title: 'Zerodha Kite', url: 'kite.zerodha.com', username: 'AB1234', category: 'banking' },
  { title: 'LinkedIn', url: 'linkedin.com', username: 'irfan@example.com', category: 'social' },
] as const;

function loginValues(index: number, random: Random) {
  const seed = LOGIN_SEEDS[index % LOGIN_SEEDS.length]!;
  // Two share a password, one is weak, the rest are strong.
  const password =
    index === 3 || index === 6
      ? 'Shared-Password-2024'
      : index === 7
        ? 'password1'
        : letters(random, 6, 'abcdefghijkmnopqrstuvwxyz') +
          digits(random, 4) +
          '#' +
          letters(random, 6);
  return {
    title: seed.title,
    url: seed.url,
    username: seed.username,
    password,
    category: seed.category,
    notes:
      index % 3 === 0 ? `${TEST_DATA_MARK}\nRecovery code: ${digits(random, 8)}` : TEST_DATA_MARK,
    profileId: 'me',
  };
}

// ---------------------------------------------------------------------------
// Documents

const DOC_TYPES: DocumentType[] = [
  'aadhaar',
  'pan',
  'passport',
  'driving_licence',
  'voter_id',
  'vehicle_rc',
  'insurance',
  'custom',
];
const PEOPLE = ['Mohammed Irfan', 'Priya Nair', 'Ananya Venkataraman Krishnamurthy', 'R Menon', ''];
const STATES = ['MH', 'KA', 'DL', 'TN', 'KL', 'TS'];
const CUSTOM_TITLES = [
  'Gym membership',
  'Office ID',
  'Library card',
  'Property tax receipt – Koramangala flat',
  'Vaccination certificate',
];

const displayDate = (date: Date) =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);

function documentNumber(type: DocumentType, random: Random): string {
  switch (type) {
    case 'aadhaar': {
      const base = String(2 + Math.floor(random() * 8)) + digits(random, 10);
      const full = base + verhoeffCheckDigit(base);
      return `${full.slice(0, 4)} ${full.slice(4, 8)} ${full.slice(8)}`;
    }
    case 'pan':
      return `${letters(random, 3)}P${letters(random, 1)}${digits(random, 4)}${letters(random, 1)}`;
    case 'passport':
      return `${letters(random, 1)}${1 + Math.floor(random() * 9)}${digits(random, 6)}`;
    case 'driving_licence':
      return `${pick(random, STATES)}${pad(1 + Math.floor(random() * 50))} 20${pad(5 + Math.floor(random() * 18))}${digits(random, 7)}`;
    case 'voter_id':
      return `${letters(random, 3)}${digits(random, 7)}`;
    case 'vehicle_rc':
      return `${pick(random, STATES)}${pad(1 + Math.floor(random() * 50))} ${letters(random, 2)} ${digits(random, 4)}`;
    case 'insurance':
      return `POL/${digits(random, 4)}/${letters(random, 2)}/${digits(random, 6)}`;
    case 'custom':
      return random() > 0.4 ? `ID-${digits(random, 6)}` : '';
  }
}

function documentValues(index: number, random: Random) {
  const type = DOC_TYPES[index % DOC_TYPES.length]!;
  const spec = documentTypeSpec(type);
  const values = emptyDocumentForm(type);
  const variant = Math.floor(index / DOC_TYPES.length);

  values.title =
    type === 'custom'
      ? CUSTOM_TITLES[variant % CUSTOM_TITLES.length]!
      : variant % 3 === 0
        ? ''
        : `${spec.label} – ${PEOPLE[variant % PEOPLE.length]?.split(' ')[0] || 'Family'}`;
  // Optional numbers are sometimes left out.
  values.number = !spec.number.required && variant % 4 === 3 ? '' : documentNumber(type, random);
  values.holderName = PEOPLE[(index + variant) % PEOPLE.length]!;
  if (spec.issuerLabel) {
    const issuers = ['RTO Pune', 'Passport Office, Bengaluru', 'HDFC ERGO', 'LIC'];
    values.issuer = spec.issuerRequired || variant % 3 !== 2 ? pick(random, issuers) : '';
  }

  // Expiry spread: expired, due in days, due in weeks, years away, none.
  const expiryDays = [-120, 5, 25, 70, 900, 3650][variant % 6]!;
  if (spec.expiry === 'required' || (spec.expiry === 'optional' && variant % 5 !== 4)) {
    values.expiresOn = displayDate(daysFromNow(expiryDays));
  }
  if (spec.hasIssuedOn && variant % 2 === 0) {
    values.issuedOn = displayDate(daysFromNow(Math.min(expiryDays - 3650 + 30, -30)));
  }
  for (const field of spec.fields) {
    if ((index + field.key.length) % 3 === 0) continue;
    values.fields[field.key] =
      field.keyboard === 'date'
        ? displayDate(new Date(1985 + (index % 20), index % 12, 1 + (index % 27)))
        : field.keyboard === 'number-pad'
          ? digits(random, 6)
          : pick(random, ['LMV, MCWG', 'Health', 'Indian', 'Maruti Swift VXi', 'Shivajinagar']);
  }
  values.notes = [TEST_DATA_MARK, index % 4 === 1 ? 'Original kept in the blue folder.' : '']
    .filter(Boolean)
    .join('\n');
  return values;
}

// Attachment patterns: none, front, front+back, 3 pages, PDF, front+PDF.
const ATTACHMENT_PATTERNS: ('front' | 'back' | 'page' | 'pdf')[][] = [
  [],
  ['front'],
  ['front', 'back'],
  ['page', 'page', 'page'],
  ['pdf'],
  ['front', 'pdf'],
];

// ---------------------------------------------------------------------------
// Synthetic files (a tiny PNG and PDF writer — no assets needed)

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  for (let index = 0; index < 4; index++) chunk[4 + index] = type.charCodeAt(index);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

/** An ID-card-like picture: tinted background, photo box and text bars. */
function makeImage(seed: number, portrait: boolean): Uint8Array {
  const width = portrait ? 620 : 960;
  const height = portrait ? 880 : 600;
  const hue = (seed * 47) % 360;
  const tint = (shift: number) => {
    const h = ((hue + shift) % 360) / 60;
    const x = 1 - Math.abs((h % 2) - 1);
    const [r, g, b] =
      h < 1
        ? [1, x, 0]
        : h < 2
          ? [x, 1, 0]
          : h < 3
            ? [0, 1, x]
            : h < 4
              ? [0, x, 1]
              : h < 5
                ? [x, 0, 1]
                : [1, 0, x];
    return [r, g, b].map((v) => Math.round(150 + v * 90)) as [number, number, number];
  };
  const [br, bg, bb] = tint(0);
  const [hr, hg, hb] = tint(180);

  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      let r = br - (y * 40) / height;
      let g = bg - (y * 40) / height;
      let b = bb - (x * 30) / width;
      const header = y < height * 0.14;
      const photo = x > width * 0.06 && x < width * 0.3 && y > height * 0.22 && y < height * 0.62;
      const bar =
        x > width * 0.36 &&
        x < width * (0.6 + ((Math.floor(y / 40) * 7) % 30) / 100) &&
        y > height * 0.24 &&
        y % 40 < 14 &&
        y < height * 0.7;
      if (header) [r, g, b] = [hr - 60, hg - 60, hb - 60];
      else if (photo) [r, g, b] = [205, 212, 222];
      else if (bar) [r, g, b] = [60, 70, 90];
      const p = row + 1 + x * 3;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
    }
  }

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 2, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlibSync(raw, { level: 3 })),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * Worst case for backups: a full-size photo of pure noise. Noise barely compresses, so
 * the stored JPEG stays big (a few MB) after the capture pipeline re-encodes it.
 */
function makeNoiseImage(): Uint8Array {
  const width = 2400;
  const height = 1600;
  const raw = randomBytes((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) raw[y * (width * 3 + 1)] = 0;
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 2, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlibSync(raw, { level: 0 })),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Incompressible PDF comment lines, about `bytes` long, to make a PDF big. */
function pdfPadding(bytes: number): string {
  const text = bytesToBase64(randomBytes(Math.ceil((bytes * 3) / 4)));
  const lines: string[] = [];
  for (let index = 0; index < text.length; index += 76) {
    lines.push(`%${text.slice(index, index + 76)}`);
  }
  return `${lines.join('\n')}\n`;
}

/** A valid multi-page text PDF, optionally padded to about `paddingBytes` more. */
function makePdf(title: string, pages: number, paddingBytes = 0): Uint8Array {
  const safe = title.replace(/[()\\]/g, '').replace(/[^\x20-\x7e]/g, '-');
  const objects: string[] = [];
  const pageIds = Array.from({ length: pages }, (_, index) => 4 + index * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pageIds.forEach((id, index) => {
    const lines = [
      `BT /F1 22 Tf 60 760 Td (${safe}) Tj ET`,
      `BT /F1 12 Tf 60 730 Td (Vaultlet test document - page ${index + 1} of ${pages}) Tj ET`,
      ...Array.from(
        { length: 30 },
        (_, line) =>
          `BT /F1 10 Tf 60 ${690 - line * 20} Td (Clause ${line + 1}: sample text for scrolling and zoom tests.) Tj ET`,
      ),
    ].join('\n');
    objects[id] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id + 1} 0 R >>`;
    objects[id + 1] = `<< /Length ${lines.length} >>\nstream\n${lines}\nendstream`;
  });

  let body = `%PDF-1.4\n${paddingBytes > 0 ? pdfPadding(paddingBytes) : ''}`;
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = body.length;
    body += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    body += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(body, (char) => char.charCodeAt(0));
}

// ---------------------------------------------------------------------------

export async function addTestData(
  counts: { cards: number; documents: number },
  onProgress?: (progress: SeedProgress) => void,
): Promise<SeedCounts> {
  assertDev();
  const repos = repositories();
  const random = prng(Date.now());
  const total = counts.cards + counts.documents;
  const result: SeedCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };

  // A handful of accounts, so debit cards have something to link to.
  const accountIds: string[] = [];
  const accountCount = counts.cards > 0 ? ACCOUNT_SEEDS.length : 0;
  for (let index = 0; index < accountCount; index++) {
    const parsed = accountFormSchema.safeParse(accountValues(index, random));
    if (!parsed.success) {
      throw new Error(`Test account ${index + 1}: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    accountIds.push(repos.accounts.create(toAccountInput(parsed.data)).id);
    result.accounts++;
  }

  const loginCount = counts.cards > 0 ? LOGIN_SEEDS.length : 0;
  for (let index = 0; index < loginCount; index++) {
    const parsed = loginFormSchema.safeParse(loginValues(index, random));
    if (!parsed.success) {
      throw new Error(`Test login ${index + 1}: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    repos.logins.create({ ...toLoginInput(parsed.data), isFavorite: index < 2 });
    result.logins++;
  }

  for (let index = 0; index < counts.cards; index++) {
    const parsed = cardFormSchema.safeParse(cardValues(index, random, accountIds));
    if (!parsed.success) {
      throw new Error(`Test card ${index + 1}: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    const input = toNewCardInput(parsed.data);
    const card = repos.cards.create({
      ...input,
      isFavorite: index % 9 === 0,
      isFrozen: index % 11 === 5,
    });
    if (card.kind === 'credit' && index < 24) {
      const perks = BENEFIT_SEEDS[index % BENEFIT_SEEDS.length]!;
      for (const perk of perks) repos.benefits.create({ cardId: card.id, ...perk });
      if (index % 2 === 0) {
        const target = [200_000_00, 500_000_00, 100_000_00][index % 3]!;
        repos.milestones.create({
          cardId: card.id,
          title: index % 4 === 0 ? 'Annual fee waiver' : 'Milestone bonus',
          target,
          spent: Math.round(target * [0.2, 0.65, 1.1, 0.9][index % 4]!),
        });
      }
    }
    result.cards++;
    onProgress?.({ done: result.cards, total });
    if (index % 5 === 4) await yield_();
  }

  for (let index = 0; index < counts.documents; index++) {
    const values = documentValues(index, random);
    const parsed = documentFormSchema.safeParse(values);
    if (!parsed.success) {
      throw new Error(
        `Test document ${index + 1} (${values.type}): ${parsed.error.issues[0]?.message ?? 'invalid'}`,
      );
    }
    const document = repos.documents.create({
      ...toNewDocumentInput(parsed.data),
      isFavorite: index % 7 === 2,
    });

    const pattern = ATTACHMENT_PATTERNS[index % ATTACHMENT_PATTERNS.length]!;
    const sources: { source: CaptureSource; role: DocumentFileRole }[] = pattern.map(
      (role, position) => {
        const pdf = role === 'pdf';
        const bytes = pdf
          ? makePdf(document.title, 1 + (index % 4))
          : makeImage(index * 3 + position, role === 'page');
        const file = writeTempFile(bytes, `seed-${index}-${position}.${pdf ? 'pdf' : 'png'}`);
        return { source: { uri: file.uri, kind: pdf ? 'pdf' : 'image' }, role };
      },
    );
    if (sources.length > 0) {
      result.files += (await attachDocumentFiles(document.id, sources)).length;
    }
    result.documents++;
    onProgress?.({ done: counts.cards + result.documents, total });
    await yield_();
  }
  return result;
}

// ---------------------------------------------------------------------------
// Store screenshots: a small, tidy vault with made-up banks and people (no real
// brands), published test card numbers and checksum-valid but fake ID numbers.

const DEMO_BANKS = { north: 'Northwind Bank', harbor: 'Harbor Bank', lotus: 'Lotus Bank' };

function demoCard(
  values: {
    number: string;
    network: CardNetwork;
    expiry: string;
    holderName: string;
    issuer: string;
    nickname: string;
    kind: CardKind;
    themeId: string;
    profileId: string;
  } & Partial<{
    creditLimit: string;
    outstanding: string;
    statementDay: string;
    dueDay: string;
    renewalMonth: string;
    accountId: string;
  }>,
) {
  return {
    cvv: values.network === 'amex' ? '1234' : '123',
    pin: '',
    removePin: false,
    helpline: '',
    creditLimit: '',
    outstanding: '',
    statementDay: '',
    dueDay: '',
    renewalMonth: '',
    accountId: '',
    notes: TEST_DATA_MARK,
    ...values,
  };
}

const demoExpiry = (yearsAhead: number, month: number) =>
  `${pad(month)}/${String(new Date().getFullYear() + yearsAhead).slice(-2)}`;

function demoAadhaar(base: string) {
  const full = base + verhoeffCheckDigit(base);
  return `${full.slice(0, 4)} ${full.slice(4, 8)} ${full.slice(8)}`;
}

/** Fills the open vault with the store-screenshot data set. Removed with the rest of the test data. */
export async function addStoreDemoData(
  onProgress?: (progress: SeedProgress) => void,
): Promise<SeedCounts> {
  assertDev();
  const repos = repositories();
  const result: SeedCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };
  const today = new Date();
  const dueDay = (offset: number) => String(((today.getDate() + offset - 1) % 28) + 1);

  // Reused on a second run, so re-seeding doesn't duplicate the family.
  const existing = repos.profiles.list();
  const person = (name: string, relation: 'spouse' | 'parent') =>
    existing.find((profile) => profile.name === name)?.id ??
    repos.profiles.create({ name, relation }).id;
  const sara = person('Sara', 'spouse');
  const dad = person('Dad', 'parent');

  const accounts = [
    {
      ...emptyAccountForm(),
      bank: DEMO_BANKS.north,
      nickname: 'Salary account',
      holderName: 'ARJUN MEHTA',
      accountType: 'salary',
      accountNumber: '50100234567890',
      ifsc: 'NWBK0001234',
      branch: 'Indiranagar',
      upiId: 'arjun@northwind',
      customerId: '81234567',
      notes: TEST_DATA_MARK,
    },
    {
      ...emptyAccountForm(sara),
      bank: DEMO_BANKS.lotus,
      nickname: 'Savings',
      holderName: 'SARA MEHTA',
      accountType: 'savings',
      accountNumber: '002301567812',
      ifsc: 'LOTS0004567',
      branch: 'Koramangala',
      upiId: 'sara@lotus',
      notes: TEST_DATA_MARK,
    },
  ];
  const accountIds: string[] = [];
  for (const [index, values] of accounts.entries()) {
    const parsed = accountFormSchema.safeParse(values);
    if (!parsed.success) {
      throw new Error(`Demo account ${index + 1}: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    accountIds.push(repos.accounts.create(toAccountInput(parsed.data)).id);
    result.accounts++;
  }

  const cards = [
    demoCard({
      number: '4111111111111111',
      network: 'visa',
      expiry: demoExpiry(3, 8),
      holderName: 'ARJUN MEHTA',
      issuer: DEMO_BANKS.north,
      nickname: 'Travel',
      kind: 'credit',
      themeId: 'midnight',
      profileId: 'me',
      creditLimit: '300000',
      outstanding: '42500',
      statementDay: dueDay(-12),
      dueDay: dueDay(4),
      renewalMonth: String(((today.getMonth() + 3) % 12) + 1),
    }),
    demoCard({
      number: '5555555555554444',
      network: 'mastercard',
      expiry: demoExpiry(2, 3),
      holderName: 'ARJUN MEHTA',
      issuer: DEMO_BANKS.harbor,
      nickname: 'Shopping',
      kind: 'credit',
      themeId: 'emerald',
      profileId: 'me',
      creditLimit: '150000',
      outstanding: '18200',
      statementDay: dueDay(-5),
      dueDay: dueDay(12),
    }),
    demoCard({
      number: luhnComplete('652212345678901'),
      network: 'rupay',
      expiry: demoExpiry(4, 11),
      holderName: 'ARJUN MEHTA',
      issuer: DEMO_BANKS.north,
      nickname: '',
      kind: 'debit',
      themeId: 'graphite',
      profileId: 'me',
      accountId: accountIds[0]!,
    }),
    demoCard({
      number: '5105105105105100',
      network: 'mastercard',
      expiry: demoExpiry(3, 1),
      holderName: 'SARA MEHTA',
      issuer: DEMO_BANKS.lotus,
      nickname: '',
      kind: 'credit',
      themeId: 'rosegold',
      profileId: sara,
      creditLimit: '200000',
      outstanding: '9600',
      statementDay: dueDay(-2),
      dueDay: dueDay(18),
    }),
    demoCard({
      number: '4012888888881881',
      network: 'visa',
      expiry: demoExpiry(2, 6),
      holderName: 'ARJUN MEHTA',
      issuer: DEMO_BANKS.harbor,
      nickname: 'Forex',
      kind: 'forex',
      themeId: 'aurora',
      profileId: 'me',
    }),
  ];
  const perks: Record<number, Omit<Parameters<typeof repos.benefits.create>[0], 'cardId'>[]> = {
    0: [
      { category: 'travel', rewardRate: 6, description: '10X points on flights and hotels' },
      { category: 'lounge', description: '8 domestic lounge visits a year' },
      { category: 'dining', rewardRate: 3, description: '3% back on dining' },
    ],
    1: [
      { category: 'online', rewardRate: 5, description: '5% back on online shopping' },
      { category: 'groceries', rewardRate: 2, description: '2% back on groceries' },
    ],
    3: [{ category: 'fuel', rewardRate: 1, description: '1% fuel surcharge waiver' }],
  };
  const total = cards.length + 7;
  for (const [index, values] of cards.entries()) {
    const parsed = cardFormSchema.safeParse(values);
    if (!parsed.success) {
      throw new Error(`Demo card ${index + 1}: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    const card = repos.cards.create({ ...toNewCardInput(parsed.data), isFavorite: index === 0 });
    for (const perk of perks[index] ?? []) repos.benefits.create({ cardId: card.id, ...perk });
    if (index === 0) {
      repos.milestones.create({
        cardId: card.id,
        title: 'Annual fee waiver',
        target: 400_000_00,
        spent: 268_000_00,
      });
    }
    result.cards++;
    onProgress?.({ done: result.cards, total });
  }

  const logins = [
    { title: 'Email', url: 'mail.example.com', username: 'arjun@example.com', category: 'email' },
    {
      title: 'Northwind NetBanking',
      url: 'netbanking.northwind.example',
      username: '81234567',
      category: 'banking',
    },
    {
      title: 'Electricity bill',
      url: 'power.example.in',
      username: '7012345678',
      category: 'other',
    },
    { title: 'Office VPN', url: '', username: 'amehta', category: 'work' },
    { title: 'Wi-Fi at home', url: '', username: '', category: 'other' },
  ];
  for (const [index, seed] of logins.entries()) {
    const parsed = loginFormSchema.safeParse({
      ...seed,
      // Two share a password so the reused-password warning shows.
      password: index === 2 || index === 4 ? 'Sunflower-Garden-42' : `Vx7#qL${index}mT9!pRw2`,
      notes: TEST_DATA_MARK,
      profileId: 'me',
    });
    if (!parsed.success) {
      throw new Error(`Demo login ${index + 1}: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    repos.logins.create({ ...toLoginInput(parsed.data), isFavorite: index === 0 });
    result.logins++;
  }

  const docs: {
    type: DocumentType;
    profileId: string;
    holderName: string;
    number: string;
    issuer?: string;
    expiresInDays?: number;
    fields?: Record<string, string>;
    files: ('front' | 'back' | 'pdf')[];
  }[] = [
    {
      type: 'aadhaar',
      profileId: 'me',
      holderName: 'Arjun Mehta',
      number: demoAadhaar('23456789012'),
      fields: { dob: '14/02/1990' },
      files: ['front', 'back'],
    },
    {
      type: 'pan',
      profileId: 'me',
      holderName: 'Arjun Mehta',
      number: 'ABCPM1234F',
      fields: { dob: '14/02/1990' },
      files: ['front'],
    },
    {
      type: 'passport',
      profileId: 'me',
      holderName: 'Arjun Mehta',
      number: 'Z1234567',
      issuer: 'Passport Office, Bengaluru',
      expiresInDays: 150,
      fields: { nationality: 'Indian', dob: '14/02/1990' },
      files: ['front', 'back'],
    },
    {
      type: 'driving_licence',
      profileId: 'me',
      holderName: 'Arjun Mehta',
      number: 'KA03 20120012345',
      issuer: 'RTO Bengaluru',
      expiresInDays: 2400,
      fields: { vehicleClasses: 'LMV, MCWG' },
      files: ['front', 'back'],
    },
    {
      type: 'insurance',
      profileId: 'me',
      holderName: 'Arjun Mehta',
      number: 'POL/2026/HM/004512',
      issuer: 'Northwind General Insurance',
      expiresInDays: 24,
      fields: { policyType: 'Health', sumInsured: '1000000' },
      files: ['pdf'],
    },
    {
      type: 'aadhaar',
      profileId: sara,
      holderName: 'Sara Mehta',
      number: demoAadhaar('34567890123'),
      files: ['front', 'back'],
    },
    {
      type: 'passport',
      profileId: dad,
      holderName: 'Vikram Mehta',
      number: 'Y7654321',
      issuer: 'Passport Office, Bengaluru',
      expiresInDays: 1800,
      fields: { nationality: 'Indian' },
      files: ['front'],
    },
  ];
  for (const [index, seed] of docs.entries()) {
    const spec = documentTypeSpec(seed.type);
    const values = emptyDocumentForm(seed.type, seed.profileId);
    values.holderName = seed.holderName;
    values.number = seed.number;
    if (seed.issuer && spec.issuerLabel) values.issuer = seed.issuer;
    if (seed.expiresInDays !== undefined) {
      values.expiresOn = displayDate(daysFromNow(seed.expiresInDays));
    }
    Object.assign(values.fields, seed.fields);
    values.notes = TEST_DATA_MARK;
    const parsed = documentFormSchema.safeParse(values);
    if (!parsed.success) {
      throw new Error(
        `Demo document ${index + 1} (${seed.type}): ${parsed.error.issues[0]?.message ?? 'invalid'}`,
      );
    }
    const document = repos.documents.create(toNewDocumentInput(parsed.data));
    const sources = seed.files.map((role, position) => {
      const pdf = role === 'pdf';
      const bytes = pdf ? makePdf(document.title, 2) : makeImage(index * 3 + position + 2, false);
      const file = writeTempFile(bytes, `demo-${index}-${position}.${pdf ? 'pdf' : 'png'}`);
      return { source: { uri: file.uri, kind: pdf ? 'pdf' : 'image' } as CaptureSource, role };
    });
    result.files += (await attachDocumentFiles(document.id, sources)).length;
    result.documents++;
    onProgress?.({ done: cards.length + result.documents, total });
    await yield_();
  }
  return result;
}

const HEAVY_PDF_BYTES = 8 * 1024 * 1024;

/**
 * Backup stress test (PERF-01): documents with worst-case attachments until about
 * `megabytes` of files are stored — a noise photo each, and every fourth a padded PDF.
 * Removed with the rest of the test data.
 */
export async function addHeavyTestData(
  megabytes: number,
  onProgress?: (progress: SeedProgress) => void,
): Promise<SeedCounts> {
  assertDev();
  const repos = repositories();
  const random = prng(Date.now());
  const result: SeedCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };
  const target = megabytes * 1024 * 1024;
  let stored = 0;
  for (let index = 0; stored < target; index++) {
    const values = documentValues(index, random);
    const parsed = documentFormSchema.safeParse(values);
    if (!parsed.success) {
      throw new Error(
        `Test document ${index + 1} (${values.type}): ${parsed.error.issues[0]?.message ?? 'invalid'}`,
      );
    }
    const document = repos.documents.create(toNewDocumentInput(parsed.data));
    const pdf = index % 4 === 3;
    const bytes = pdf ? makePdf(document.title, 1, HEAVY_PDF_BYTES) : makeNoiseImage();
    const file = writeTempFile(bytes, `heavy-${index}.${pdf ? 'pdf' : 'png'}`);
    const attached = await attachDocumentFiles(document.id, [
      { source: { uri: file.uri, kind: pdf ? 'pdf' : 'image' }, role: pdf ? 'pdf' : 'front' },
    ]);
    stored += attached.reduce((sum, item) => sum + item.size, 0);
    result.files += attached.length;
    result.documents++;
    onProgress?.({
      done: Math.min(Math.round(stored / (1024 * 1024)), megabytes),
      total: megabytes,
      unit: 'MB',
    });
    await yield_();
  }
  return result;
}

/** Removes only records created by `addTestData` (matched by the notes tag). */
export function removeTestData(): {
  accounts: number;
  logins: number;
  cards: number;
  documents: number;
} {
  assertDev();
  const repos = repositories();
  const isTest = (notes: string | null) => notes?.startsWith(TEST_DATA_MARK) ?? false;
  const cards = repos.cards.list().filter((card) => isTest(card.notes));
  for (const card of cards) repos.cards.remove(card.id);
  const documents = repos.documents.list().filter((document) => isTest(document.notes));
  for (const document of documents) removeDocument(document.id);
  const accounts = repos.accounts.list().filter((account) => isTest(account.notes));
  for (const account of accounts) repos.accounts.remove(account.id);
  // Login notes are secret, so they're read one by one (dev only).
  const logins = repos.logins
    .list()
    .filter((login) => login.hasNotes && isTest(repos.logins.getSecret(login.id).notes));
  for (const login of logins) repos.logins.remove(login.id);
  return {
    accounts: accounts.length,
    logins: logins.length,
    cards: cards.length,
    documents: documents.length,
  };
}
