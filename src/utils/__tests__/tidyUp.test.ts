import type { BankAccountSummary, CardSummary, DocumentRecord, LoginSummary } from '@/interfaces';

import { type TidyInput, tidySuggestions } from '../tidyUp';

const now = new Date(2026, 9, 22);
const stamp = { createdAt: '2026-01-05T10:00:00.000Z', updatedAt: '2026-01-05T10:00:00.000Z' };

const card = (id: string, extra: Partial<CardSummary> = {}): CardSummary =>
  ({
    ...stamp,
    id,
    nickname: 'Millennia',
    issuer: 'HDFC Bank',
    network: 'visa',
    kind: 'credit',
    last4: '4242',
    expMonth: 9,
    expYear: 2030,
    ...extra,
  }) as CardSummary;

const doc = (id: string, extra: Partial<DocumentRecord> = {}): DocumentRecord =>
  ({
    ...stamp,
    id,
    type: 'passport',
    title: 'Passport',
    number: null,
    holderName: 'Asha Rao',
    profileId: 'me',
    expiresOn: null,
    fields: {},
    ...extra,
  }) as DocumentRecord;

const input = (extra: Partial<TidyInput>): TidyInput => ({
  cards: [],
  documents: [],
  accounts: [],
  logins: [],
  documentsWithFiles: new Set(),
  ignored: new Set(),
  ...extra,
});

describe('tidySuggestions', () => {
  it('spots the same card, document, account and login saved twice', () => {
    const result = tidySuggestions(
      input({
        cards: [card('c1'), card('c2'), card('c3', { last4: '1111' })],
        documents: [
          doc('d1', { number: 'A1234567' }),
          doc('d2', { number: 'a 1234 567' }),
          doc('d3', { type: 'pan', number: 'A1234567' }),
        ],
        accounts: [
          { ...stamp, id: 'a1', bank: 'HDFC Bank', nickname: 'Salary', last4: '6789' },
          { ...stamp, id: 'a2', bank: 'hdfc bank ', nickname: 'Main', last4: '6789' },
        ] as BankAccountSummary[],
        logins: [
          {
            ...stamp,
            id: 'l1',
            title: 'Netflix',
            url: 'https://www.netflix.com',
            username: 'Me@x.com',
            passwordChangedAt: stamp.createdAt,
          },
          {
            ...stamp,
            id: 'l2',
            title: 'Netflix app',
            url: 'netflix.com/login',
            username: 'me@x.com',
            passwordChangedAt: stamp.createdAt,
          },
        ] as LoginSummary[],
        documentsWithFiles: new Set(['d1', 'd2', 'd3']),
      }),
      now,
    );
    expect(result.map((item) => item.key)).toEqual([
      'dup-card:c1,c2',
      'dup-document:d1,d2',
      'dup-account:a1,a2',
      'dup-login:l1,l2',
    ]);
  });

  it('flags cards expired over a month ago, not ones that just lapsed', () => {
    const keys = tidySuggestions(
      input({
        cards: [
          card('old', { expMonth: 6, expYear: 2026 }),
          card('recent', { expMonth: 9, expYear: 2026, last4: '1111' }),
        ],
      }),
      now,
    ).map((item) => item.key);
    expect(keys).toEqual(['old-card:old']);
  });

  it('calls an expired document old only when a newer copy for the same person exists', () => {
    const keys = tidySuggestions(
      input({
        documents: [
          doc('expired', { expiresOn: '2025-01-01' }),
          doc('renewed', { expiresOn: '2035-01-01' }),
          doc('lone', { type: 'driving_licence', title: 'Licence', expiresOn: '2025-01-01' }),
          doc('other-person', { holderName: 'Ravi', expiresOn: '2024-01-01' }),
        ],
        documentsWithFiles: new Set(['expired', 'renewed', 'lone', 'other-person']),
      }),
      now,
    ).map((item) => item.key);
    expect(keys).toEqual(['old-document:expired']);
  });

  it('lists documents without a scan and leaves out ignored suggestions', () => {
    const base = input({ documents: [doc('d1'), doc('d2', { holderName: 'Ravi' })] });
    expect(tidySuggestions(base, now).map((item) => item.key)).toEqual([
      'no-scan:d1',
      'no-scan:d2',
    ]);
    expect(
      tidySuggestions({ ...base, ignored: new Set(['no-scan:d1']) }, now).map((item) => item.key),
    ).toEqual(['no-scan:d2']);
  });
});

describe('tidySuggestions with family', () => {
  it("doesn't call a document replaced by someone else's newer one", () => {
    const keys = tidySuggestions(
      input({
        documents: [
          doc('mine', { expiresOn: '2025-01-01', holderName: null }),
          doc('hers', { expiresOn: '2035-01-01', holderName: null, profileId: 'priya' }),
        ],
        documentsWithFiles: new Set(['mine', 'hers']),
      }),
      now,
    ).map((item) => item.key);
    expect(keys).toEqual([]);
  });
});
