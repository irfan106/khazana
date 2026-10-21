import type { CardSummary, DocumentRecord } from '@/interfaces';

import { attentionItems, nextDueDate } from '../attention';

const now = new Date(2026, 9, 20); // 20 Oct 2026

const card = (overrides: Partial<CardSummary>): CardSummary =>
  ({
    id: 'c1',
    nickname: '',
    issuer: 'HDFC Bank',
    network: 'visa',
    kind: 'credit',
    holderName: 'A KUMAR',
    last4: '4242',
    expMonth: 12,
    expYear: 2030,
    hasCvv: true,
    hasPin: false,
    accountId: null,
    renewalMonth: null,
    helpline: null,
    currency: 'INR',
    creditLimit: null,
    outstanding: null,
    statementDay: null,
    dueDay: null,
    themeId: 'frost',
    isFrozen: false,
    isFavorite: false,
    sortOrder: 1,
    notes: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }) as CardSummary;

const doc = (overrides: Partial<DocumentRecord>): DocumentRecord =>
  ({
    id: 'd1',
    type: 'passport',
    title: 'Passport',
    number: null,
    holderName: null,
    issuedOn: null,
    expiresOn: null,
    issuer: null,
    fields: {},
    isFavorite: false,
    sortOrder: 1,
    notes: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }) as DocumentRecord;

describe('nextDueDate', () => {
  it('uses this month when the day is still ahead, else next month', () => {
    expect(nextDueDate(25, now)).toEqual(new Date(2026, 9, 25));
    expect(nextDueDate(20, now)).toEqual(new Date(2026, 9, 20));
    expect(nextDueDate(5, now)).toEqual(new Date(2026, 10, 5));
  });

  it('clamps to the last day of short months', () => {
    expect(nextDueDate(31, new Date(2026, 10, 10))).toEqual(new Date(2026, 10, 30));
  });
});

describe('attentionItems', () => {
  it('lists bills due within a week and skips later ones', () => {
    const items = attentionItems(
      [card({ id: 'a', dueDay: 22 }), card({ id: 'b', dueDay: 15 })],
      [],
      now,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'bill', entityId: 'a', days: 2, status: 'due in 2d' });
  });

  it('flags cards expiring this month or already expired', () => {
    const items = attentionItems(
      [
        card({ id: 'soon', expMonth: 10, expYear: 2026 }),
        card({ id: 'gone', expMonth: 8, expYear: 2026 }),
        card({ id: 'fine', expMonth: 12, expYear: 2027 }),
      ],
      [],
      now,
    );
    expect(items.map((item) => item.entityId)).toEqual(['soon', 'gone']);
    expect(items[0]!.status).toBe('expires in 11d');
    expect(items[1]!.status).toMatch(/^expired \d+d ago$/);
  });

  it('puts upcoming items before past ones, most urgent first', () => {
    const items = attentionItems(
      [card({ id: 'bill', dueDay: 25 })],
      [
        doc({ id: 'old', expiresOn: '2026-01-01' }),
        doc({ id: 'recent', expiresOn: '2026-10-10' }),
        doc({ id: 'tomorrow', expiresOn: '2026-10-21' }),
        doc({ id: 'later', expiresOn: '2027-06-01' }),
      ],
      now,
    );
    expect(items.map((item) => item.entityId)).toEqual(['tomorrow', 'bill', 'recent', 'old']);
  });
});
