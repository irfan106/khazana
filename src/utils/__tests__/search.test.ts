import type { BankAccountSummary, CardSummary, DocumentRecord, LoginSummary } from '@/interfaces';

import { isStorableSearch, searchVault, splitMatch } from '../search';

const base = { createdAt: '', updatedAt: '' };

const card = (overrides: Partial<CardSummary>): CardSummary => ({
  ...base,
  id: 'c',
  nickname: 'Regalia',
  issuer: 'HDFC Bank',
  network: 'visa',
  kind: 'credit',
  holderName: 'A KUMAR',
  last4: '1111',
  expMonth: 9,
  expYear: 2032,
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
  profileId: 'me',
  sortOrder: 1,
  notes: null,
  ...overrides,
});

const passport: DocumentRecord = {
  ...base,
  id: 'd',
  type: 'passport',
  title: 'Travel passport',
  number: 'K1234567',
  holderName: 'A Kumar',
  issuedOn: null,
  expiresOn: null,
  issuer: 'Pune',
  fields: { nationality: 'Indian', fileNumber: 'PN1234567890' },
  isFavorite: false,
  profileId: 'me',
  sortOrder: 1,
  notes: null,
};

describe('searchVault', () => {
  const cards = [
    card({ id: 'a' }),
    card({ id: 'b', nickname: 'Amazon Pay', issuer: 'ICICI Bank', last4: '4242' }),
  ];

  it('matches cards by name, bank and last 4, best match first', () => {
    expect(searchVault('icici', cards, []).cards.map((hit) => hit.item.id)).toEqual(['b']);
    expect(searchVault('4242', cards, []).cards[0]!.item.id).toBe('b');
    expect(searchVault('bank', cards, []).cards).toHaveLength(2);
    expect(searchVault('reg', cards, []).cards[0]).toMatchObject({
      context: 'HDFC Bank · •••• 1111',
    });
  });

  it('matches documents by title, type, holder and last 4 only', () => {
    expect(searchVault('passport', [], [passport]).documents).toHaveLength(1);
    expect(searchVault('4567', [], [passport]).documents).toHaveLength(1);
    expect(searchVault('K123', [], [passport]).documents).toHaveLength(0);
    // Long numeric extra fields are not searchable.
    expect(searchVault('PN123', [], [passport]).documents).toHaveLength(0);
    expect(searchVault('pune', [], [passport]).documents[0]!.context).toBe('Pune');
  });

  it('returns nothing for blank queries', () => {
    expect(searchVault('  ', cards, [passport])).toEqual({
      accounts: [],
      cards: [],
      documents: [],
      logins: [],
    });
  });
});

describe('search helpers', () => {
  it('never stores queries with digits', () => {
    expect(isStorableSearch('hdfc')).toBe(true);
    expect(isStorableSearch('4111')).toBe(false);
    expect(isStorableSearch('a')).toBe(false);
  });

  it('splits around a case-insensitive match', () => {
    expect(splitMatch('HDFC Bank', 'bank')).toEqual(['HDFC ', 'Bank', '']);
    expect(splitMatch('HDFC Bank', 'axis')).toBeNull();
  });
});

describe('searchVault accounts', () => {
  const account: BankAccountSummary = {
    ...base,
    id: 'a',
    bank: 'State Bank of India',
    nickname: 'Salary account',
    holderName: 'A KUMAR',
    accountType: 'salary',
    last4: '4567',
    ifsc: 'SBIN0004567',
    branch: null,
    upiId: 'akumar@oksbi',
    hasCustomerId: true,
    hasNetBankingId: false,
    hasMpin: true,
    hasUpiPin: false,
    isFavorite: false,
    profileId: 'me',
    sortOrder: 1,
    notes: null,
  };

  it('matches bank, nickname, last 4 and UPI ID', () => {
    for (const query of ['state', 'salary', '4567', 'akumar']) {
      expect(searchVault(query, [], [], [account]).accounts).toHaveLength(1);
    }
    expect(searchVault('salary', [], [], [account]).accounts[0]!.context).toBe(
      'State Bank of India · Salary · •••• 4567',
    );
  });
});

describe('searchVault logins', () => {
  const login: LoginSummary = {
    ...base,
    id: 'l',
    title: 'Netflix',
    url: 'https://www.netflix.com',
    username: 'me@example.com',
    category: 'other',
    hasNotes: false,
    passwordChangedAt: '',
    isFavorite: false,
    profileId: 'me',
    sortOrder: 1,
  };

  it('matches site, address and username', () => {
    for (const query of ['netf', 'netflix.com', 'me@ex']) {
      expect(searchVault(query, [], [], [], [login]).logins).toHaveLength(1);
    }
    expect(searchVault('netflix', [], [], [], [login]).logins[0]!.context).toBe('me@example.com');
  });
});
