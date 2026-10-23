/**
 * @jest-environment node
 */
import type { NewCardInput } from '@/interfaces';
import { createAccountRepository } from '@/services/repositories/accountRepository';
import {
  createBenefitRepository,
  createMilestoneRepository,
} from '@/services/repositories/benefitRepository';
import {
  createBundleRepository,
  createRenewalCheckRepository,
} from '@/services/repositories/bundleRepository';
import { createCardRepository } from '@/services/repositories/cardRepository';
import { createDocumentRepository } from '@/services/repositories/documentRepository';
import { createLoginRepository } from '@/services/repositories/loginRepository';
import { createProfileRepository } from '@/services/repositories/profileRepository';
import { createReminderRepository } from '@/services/repositories/reminderRepository';
import { createTagRepository } from '@/services/repositories/tagRepository';
import { createTidyRepository } from '@/services/repositories/tidyRepository';

import { createTestDatabase } from '../../../../jest/testDatabase';

const sampleCard: NewCardInput = {
  nickname: 'Regalia',
  issuer: 'HDFC Bank',
  network: 'visa',
  kind: 'credit',
  holderName: 'A Kumar',
  pan: '4111 1111 1111 1111',
  cvv: '123',
  expMonth: 9,
  expYear: 2032,
  creditLimit: 1_000_000_00,
  dueDay: 5,
  themeId: 'frost',
};

let testDb: ReturnType<typeof createTestDatabase>;
beforeEach(() => {
  testDb = createTestDatabase();
});
afterEach(() => testDb.close());

describe('card repository', () => {
  it('creates cards with normalised number and derived last4', () => {
    const cards = createCardRepository(testDb.db);
    const card = cards.create(sampleCard);
    expect(card).toMatchObject({
      nickname: 'Regalia',
      last4: '1111',
      hasCvv: true,
      currency: 'INR',
    });
    expect(cards.getSecret(card.id)).toEqual({ pan: '4111111111111111', cvv: '123' });
  });

  it('never exposes the full number or CVV in summaries', () => {
    const cards = createCardRepository(testDb.db);
    cards.create(sampleCard);
    const [summary] = cards.list();
    expect(summary).not.toHaveProperty('pan');
    expect(summary).not.toHaveProperty('cvv');
    expect(JSON.stringify(cards.list())).not.toContain('4111111111111111');
  });

  it('orders by sortOrder and appends new cards', () => {
    const cards = createCardRepository(testDb.db);
    const a = cards.create({ ...sampleCard, nickname: 'A' });
    const b = cards.create({ ...sampleCard, nickname: 'B', pan: '5500000000000004' });
    expect(cards.list().map((card) => card.nickname)).toEqual(['A', 'B']);

    cards.move(b.id, a.sortOrder - 0.5);
    expect(cards.list().map((card) => card.nickname)).toEqual(['B', 'A']);
  });

  it('updates partially and re-derives last4', () => {
    const cards = createCardRepository(testDb.db);
    const card = cards.create(sampleCard);
    const updated = cards.update(card.id, {
      pan: '5500 0000 0000 0004',
      isFrozen: true,
      cvv: null,
    });
    expect(updated).toMatchObject({
      last4: '0004',
      isFrozen: true,
      hasCvv: false,
      nickname: 'Regalia',
    });
  });

  it('validates number and expiry', () => {
    const cards = createCardRepository(testDb.db);
    expect(() => cards.create({ ...sampleCard, pan: '1234' })).toThrow('12–19 digits');
    expect(() => cards.create({ ...sampleCard, expMonth: 13 })).toThrow('Invalid expiry month.');
    const card = cards.create(sampleCard);
    expect(() => cards.update(card.id, { expYear: 1999 })).toThrow('Invalid expiry year.');
  });

  it('removes a card with its reminders and tags', () => {
    const cards = createCardRepository(testDb.db);
    const reminders = createReminderRepository(testDb.db);
    const tags = createTagRepository(testDb.db);
    const card = cards.create(sampleCard);
    const travel = tags.create('Travel');
    tags.attach(travel.id, 'card', card.id);
    reminders.create({
      entityType: 'card',
      entityId: card.id,
      kind: 'bill_due',
      leadDays: 3,
      fireAt: '2026-10-02T04:30:00.000Z',
    });

    cards.remove(card.id);
    expect(cards.get(card.id)).toBeNull();
    expect(reminders.listForEntity('card', card.id)).toHaveLength(0);
    expect(tags.tagsFor('card', card.id)).toHaveLength(0);
    expect(tags.list()).toHaveLength(1); // the tag itself survives
  });

  it('throws NotFound for unknown ids', () => {
    const cards = createCardRepository(testDb.db);
    expect(() => cards.getSecret('missing')).toThrow('not found');
    expect(() => cards.update('missing', { nickname: 'x' })).toThrow('not found');
  });
});

describe('document repository', () => {
  it('round-trips type-specific fields', () => {
    const documents = createDocumentRepository(testDb.db);
    const passport = documents.create({
      type: 'passport',
      title: 'My passport',
      number: 'K1234567',
      expiresOn: '2031-04-30',
      fields: { placeOfIssue: 'Mumbai', fileNumber: 'MU1234' },
    });
    expect(documents.get(passport.id)?.fields).toEqual({
      placeOfIssue: 'Mumbai',
      fileNumber: 'MU1234',
    });

    const updated = documents.update(passport.id, { fields: { placeOfIssue: 'Pune' } });
    expect(updated.fields).toEqual({ placeOfIssue: 'Pune' });
    expect(updated.number).toBe('K1234567');
  });

  it('lists documents expiring before a date', () => {
    const documents = createDocumentRepository(testDb.db);
    documents.create({ type: 'passport', title: 'Soon', expiresOn: '2026-11-01' });
    documents.create({ type: 'driving_licence', title: 'Later', expiresOn: '2035-01-01' });
    documents.create({ type: 'pan', title: 'Never' });
    expect(documents.listExpiringBefore('2027-01-01').map((doc) => doc.title)).toEqual(['Soon']);
  });

  it('tracks file metadata and returns blob ids on delete', () => {
    const documents = createDocumentRepository(testDb.db);
    const doc = documents.create({ type: 'aadhaar', title: 'Aadhaar' });
    documents.files.add({
      id: 'blob-front',
      documentId: doc.id,
      role: 'front',
      mime: 'image/jpeg',
      size: 1000,
    });
    documents.files.add({
      id: 'blob-back',
      documentId: doc.id,
      role: 'back',
      mime: 'image/jpeg',
      size: 900,
    });

    expect(documents.files.list(doc.id).map((file) => [file.id, file.position])).toEqual([
      ['blob-front', 0],
      ['blob-back', 1],
    ]);

    expect(documents.remove(doc.id).sort()).toEqual(['blob-back', 'blob-front']);
    expect(documents.files.list(doc.id)).toHaveLength(0);
    expect(documents.get(doc.id)).toBeNull();
  });

  it('returns the first file of every document as its cover', () => {
    const documents = createDocumentRepository(testDb.db);
    const passport = documents.create({ type: 'passport', title: 'Passport' });
    const pan = documents.create({ type: 'pan', title: 'PAN' });
    documents.create({ type: 'aadhaar', title: 'No files' });
    const file = (id: string, documentId: string) =>
      documents.files.add({ id, documentId, role: 'front', mime: 'image/jpeg', size: 1 });
    file('passport-1', passport.id);
    file('pan-1', pan.id);
    file('passport-2', passport.id);

    const covers = documents.files.covers();
    expect(Object.keys(covers).sort()).toEqual([pan.id, passport.id].sort());
    expect(covers[passport.id]?.id).toBe('passport-1');
    expect(covers[pan.id]?.id).toBe('pan-1');
  });

  it('refuses files for unknown documents', () => {
    const documents = createDocumentRepository(testDb.db);
    expect(() =>
      documents.files.add({
        id: 'x',
        documentId: 'nope',
        role: 'front',
        mime: 'image/jpeg',
        size: 1,
      }),
    ).toThrow('not found');
  });
});

describe('reminder repository', () => {
  it('lists upcoming enabled reminders in order', () => {
    const reminders = createReminderRepository(testDb.db);
    const base = {
      entityType: 'card' as const,
      entityId: 'c1',
      kind: 'bill_due' as const,
      leadDays: 3,
    };
    reminders.create({ ...base, fireAt: '2026-12-01T00:00:00.000Z' });
    reminders.create({ ...base, fireAt: '2026-11-01T00:00:00.000Z' });
    reminders.create({ ...base, fireAt: '2026-10-15T00:00:00.000Z', enabled: false });
    reminders.create({ ...base, fireAt: '2026-01-01T00:00:00.000Z' });

    expect(reminders.listUpcoming('2026-10-01T00:00:00.000Z').map((r) => r.fireAt)).toEqual([
      '2026-11-01T00:00:00.000Z',
      '2026-12-01T00:00:00.000Z',
    ]);
  });

  it('stores notification ids and removes by entity', () => {
    const reminders = createReminderRepository(testDb.db);
    const reminder = reminders.create({
      entityType: 'document',
      entityId: 'd1',
      kind: 'doc_expiry',
      leadDays: 30,
      fireAt: '2027-01-01T00:00:00.000Z',
    });
    expect(reminders.update(reminder.id, { notificationId: 'os-123' }).notificationId).toBe(
      'os-123',
    );
    expect(reminders.removeForEntity('document', 'd1').map((r) => r.notificationId)).toEqual([
      'os-123',
    ]);
    expect(reminders.list()).toHaveLength(0);
  });
});

describe('tag repository', () => {
  it('dedupes by name and attaches idempotently', () => {
    const tags = createTagRepository(testDb.db);
    const a = tags.create(' Travel ');
    expect(tags.create('Travel').id).toBe(a.id);
    expect(() => tags.create('  ')).toThrow('Tag name is required.');

    tags.attach(a.id, 'card', 'c1');
    tags.attach(a.id, 'card', 'c1');
    expect(tags.tagsFor('card', 'c1')).toHaveLength(1);

    tags.detach(a.id, 'card', 'c1');
    expect(tags.tagsFor('card', 'c1')).toHaveLength(0);
  });
});

describe('card PIN', () => {
  it('stores the PIN out of summaries and keeps it on unrelated edits', () => {
    const cards = createCardRepository(testDb.db);
    const card = cards.create({ ...sampleCard, kind: 'debit', pin: '4321' });
    expect(card.hasPin).toBe(true);
    expect(JSON.stringify(cards.list())).not.toContain('4321');
    expect(cards.getPin(card.id)).toBe('4321');

    cards.update(card.id, { nickname: 'Daily', pin: undefined });
    expect(cards.getPin(card.id)).toBe('4321');
    cards.update(card.id, { pin: null });
    expect(cards.get(card.id)?.hasPin).toBe(false);
    expect(() => cards.update(card.id, { pin: '12' })).toThrow('PIN must be 4–6 digits.');
  });
});

describe('account repository', () => {
  const sampleAccount = {
    bank: 'HDFC Bank',
    accountType: 'savings' as const,
    accountNumber: '5010 0123 4567 89',
    ifsc: 'hdfc0001234',
    customerId: '12345678',
    mpin: '1234',
    upiPin: '654321',
  };

  it('keeps numbers, logins and PINs out of summaries', () => {
    const accounts = createAccountRepository(testDb.db);
    const account = accounts.create(sampleAccount);
    expect(account).toMatchObject({
      nickname: 'HDFC Bank',
      last4: '6789',
      ifsc: 'HDFC0001234',
      hasCustomerId: true,
      hasNetBankingId: false,
      hasMpin: true,
      hasUpiPin: true,
    });
    const listed = JSON.stringify(accounts.list());
    for (const secret of ['50100123456789', '12345678', '1234', '654321']) {
      expect(listed).not.toContain(`"${secret}"`);
    }
    expect(accounts.getSecret(account.id)).toEqual({
      accountNumber: '50100123456789',
      customerId: '12345678',
      netBankingId: null,
    });
    expect(accounts.getPins(account.id)).toEqual({ mpin: '1234', upiPin: '654321' });
  });

  it('keeps PINs unless replaced or cleared, and validates them', () => {
    const accounts = createAccountRepository(testDb.db);
    const { id } = accounts.create(sampleAccount);
    accounts.update(id, { nickname: 'Salary', mpin: undefined, upiPin: undefined });
    expect(accounts.getPins(id)).toEqual({ mpin: '1234', upiPin: '654321' });
    accounts.update(id, { mpin: '987654', upiPin: null });
    expect(accounts.getPins(id)).toEqual({ mpin: '987654', upiPin: null });
    expect(accounts.get(id)).toMatchObject({ nickname: 'Salary', hasUpiPin: false });
    expect(() => accounts.update(id, { mpin: '12345' })).toThrow('PIN must be 4 or 6 digits.');
    expect(() => accounts.create({ ...sampleAccount, accountNumber: '123' })).toThrow();
  });

  it('unlinks debit cards when the account is deleted', () => {
    const accounts = createAccountRepository(testDb.db);
    const cards = createCardRepository(testDb.db);
    const account = accounts.create(sampleAccount);
    const card = cards.create({ ...sampleCard, kind: 'debit', accountId: account.id });
    expect(cards.get(card.id)?.accountId).toBe(account.id);

    accounts.remove(account.id);
    expect(accounts.list()).toHaveLength(0);
    expect(cards.get(card.id)?.accountId).toBeNull();
  });
});

describe('login repository', () => {
  const netflix = {
    title: 'Netflix',
    url: 'netflix.com',
    username: 'me@example.com',
    password: 'Correct-Horse-9-Battery',
    category: 'other' as const,
    notes: 'Recovery: 1234-5678',
  };

  it('keeps passwords and notes out of summaries', () => {
    const logins = createLoginRepository(testDb.db);
    const login = logins.create(netflix);
    expect(login).toMatchObject({ title: 'Netflix', username: 'me@example.com', hasNotes: true });
    const listed = JSON.stringify(logins.list());
    expect(listed).not.toContain('Correct-Horse');
    expect(listed).not.toContain('1234-5678');
    expect(logins.getSecret(login.id)).toEqual({
      password: 'Correct-Horse-9-Battery',
      notes: 'Recovery: 1234-5678',
    });
  });

  it('flags weak and reused passwords', () => {
    const logins = createLoginRepository(testDb.db);
    const a = logins.create(netflix);
    const b = logins.create({ ...netflix, title: 'Prime' });
    const c = logins.create({ ...netflix, title: 'Wifi', password: 'password1' });
    const health = logins.health();
    expect(health[a.id]).toEqual({ weak: false, reused: true });
    expect(health[b.id]).toEqual({ weak: false, reused: true });
    expect(health[c.id]).toEqual({ weak: true, reused: false });
  });

  it('moves passwordChangedAt only when the password really changes', async () => {
    const logins = createLoginRepository(testDb.db);
    const login = logins.create(netflix);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(
      logins.update(login.id, { password: netflix.password, title: 'Netflix India' }),
    ).toMatchObject({ title: 'Netflix India', passwordChangedAt: login.passwordChangedAt });
    const changed = logins.update(login.id, { password: 'Another-Strong-Pass-42' });
    expect(changed.passwordChangedAt > login.passwordChangedAt).toBe(true);
    expect(() => logins.update(login.id, { password: '' })).toThrow('Password is required.');

    logins.remove(login.id);
    expect(logins.list()).toHaveLength(0);
  });
});

describe('benefit and milestone repositories', () => {
  it('stores perks, validates rates and goes away with the card', () => {
    const cards = createCardRepository(testDb.db);
    const benefits = createBenefitRepository(testDb.db);
    const milestones = createMilestoneRepository(testDb.db);
    const card = cards.create(sampleCard);

    const perk = benefits.create({
      cardId: card.id,
      category: 'online',
      merchant: ' Flipkart ',
      rewardRate: 5,
      description: ' 5% cashback ',
    });
    expect(perk).toMatchObject({ merchant: 'Flipkart', description: '5% cashback', rewardRate: 5 });
    expect(() => benefits.update(perk.id, { rewardRate: 120 })).toThrow();
    expect(() =>
      benefits.create({ cardId: card.id, category: 'fuel', description: ' ' }),
    ).toThrow();

    const target = milestones.create({ cardId: card.id, title: 'Fee waiver', target: 200_000_00 });
    expect(milestones.addSpend(target.id, 5_000_00).spent).toBe(5_000_00);
    expect(milestones.addSpend(target.id, 2_500_00).spent).toBe(7_500_00);
    expect(milestones.reset(target.id).spent).toBe(0);
    expect(() => milestones.create({ cardId: card.id, title: 'x', target: 0 })).toThrow();

    cards.remove(card.id);
    expect(benefits.list()).toHaveLength(0);
    expect(milestones.list()).toHaveLength(0);
  });

  it('saves the renewal month and own helpline on the card', () => {
    const cards = createCardRepository(testDb.db);
    const card = cards.create({ ...sampleCard, renewalMonth: 3, helpline: ' 1800 123 4567 ' });
    expect(card).toMatchObject({ renewalMonth: 3, helpline: '1800 123 4567' });
    expect(cards.update(card.id, { helpline: '' }).helpline).toBeNull();
    expect(() => cards.update(card.id, { renewalMonth: 13 })).toThrow('Invalid renewal month.');
  });
});

describe('bundle and renewal check repositories', () => {
  it('keeps documents in order, once each, and drops deleted ones', () => {
    const docs = createDocumentRepository(testDb.db);
    const bundles = createBundleRepository(testDb.db);
    const aadhaar = docs.create({ type: 'aadhaar', title: 'Aadhaar' });
    const pan = docs.create({ type: 'pan', title: 'PAN' });

    const kyc = bundles.create({
      name: ' KYC ',
      presetId: 'kyc',
      documentIds: [pan.id, aadhaar.id, pan.id, 'missing'],
    });
    expect(kyc).toMatchObject({ name: 'KYC', presetId: 'kyc', documentIds: [pan.id, aadhaar.id] });
    expect(bundles.update(kyc.id, { documentIds: [aadhaar.id] }).documentIds).toEqual([aadhaar.id]);
    expect(() => bundles.create({ name: ' ', documentIds: [] })).toThrow();

    docs.remove(aadhaar.id);
    expect(bundles.get(kyc.id).documentIds).toEqual([]);
    bundles.remove(kyc.id);
    expect(bundles.list()).toHaveLength(0);
  });

  it('ticks items and starts over when the expiry changes', () => {
    const docs = createDocumentRepository(testDb.db);
    const checks = createRenewalCheckRepository(testDb.db);
    const passport = docs.create({ type: 'passport', title: 'Passport', expiresOn: '2027-01-01' });

    checks.set(passport.id, 'old-passport', true);
    checks.set(passport.id, 'old-passport', true);
    checks.set(passport.id, 'fee', true);
    checks.set(passport.id, 'fee', false);
    expect(checks.list(passport.id).map((check) => check.itemId)).toEqual(['old-passport']);

    docs.update(passport.id, { notes: 'unchanged expiry' });
    expect(checks.list(passport.id)).toHaveLength(1);
    docs.update(passport.id, { expiresOn: '2037-01-01' });
    expect(checks.list(passport.id)).toHaveLength(0);
  });
});

describe('tidy repository', () => {
  it('remembers ignored suggestions once and forgets them on request', () => {
    const tidy = createTidyRepository(testDb.db);
    tidy.ignore('no-scan:d1');
    tidy.ignore('no-scan:d1');
    tidy.ignore('dup-card:c1,c2');
    expect([...tidy.ignored()].sort()).toEqual(['dup-card:c1,c2', 'no-scan:d1']);
    tidy.unignore('no-scan:d1');
    expect([...tidy.ignored()]).toEqual(['dup-card:c1,c2']);
    tidy.reset();
    expect(tidy.ignored().size).toBe(0);
  });
});

describe('profile repository', () => {
  it('starts with Me, which can be renamed but not removed', () => {
    const people = createProfileRepository(testDb.db);
    expect(people.list().map((person) => [person.id, person.name, person.relation])).toEqual([
      ['me', 'Me', 'self'],
    ]);
    expect(people.update('me', { name: ' Irfan ', relation: 'child' })).toMatchObject({
      name: 'Irfan',
      relation: 'self',
    });
    expect(() => people.remove('me')).toThrow();
    expect(() => people.create({ name: ' ', relation: 'spouse' })).toThrow();
  });

  it('gives items an owner and hands them back to Me when a person is removed', () => {
    const people = createProfileRepository(testDb.db);
    const cards = createCardRepository(testDb.db);
    const docs = createDocumentRepository(testDb.db);
    const priya = people.create({ name: 'Priya  Nair', relation: 'spouse' });
    expect(priya).toMatchObject({ name: 'Priya Nair', relation: 'spouse' });

    const mine = cards.create(sampleCard);
    const hers = cards.create({ ...sampleCard, profileId: priya.id });
    const pan = docs.create({ type: 'pan', title: 'PAN' });
    expect(mine.profileId).toBe('me');
    expect(hers.profileId).toBe(priya.id);

    people.assign('document', [pan.id], priya.id);
    expect(docs.get(pan.id)?.profileId).toBe(priya.id);
    expect(cards.update(mine.id, { profileId: priya.id }).profileId).toBe(priya.id);

    people.remove(priya.id);
    expect(cards.list().map((card) => card.profileId)).toEqual(['me', 'me']);
    expect(docs.get(pan.id)?.profileId).toBe('me');
    expect(people.list()).toHaveLength(1);
  });
});

describe('sort by name', () => {
  it('creates people and moves items together, or changes nothing', () => {
    const people = createProfileRepository(testDb.db);
    const cards = createCardRepository(testDb.db);
    const card = cards.create(sampleCard);
    const other = cards.create({ ...sampleCard, holderName: 'Ananya' });

    expect(() =>
      people.sort([
        { newName: 'Priya', items: [{ entity: 'card', ids: [card.id] }] },
        { newName: ' ', items: [{ entity: 'card', ids: [other.id] }] },
      ]),
    ).toThrow();
    expect(people.list()).toHaveLength(1);
    expect(cards.get(card.id)?.profileId).toBe('me');

    const longName = 'Ananya Venkataraman Krishnamurthy';
    expect(
      people.sort([
        { newName: longName, items: [{ entity: 'card', ids: [other.id] }] },
        { profileId: 'me', items: [{ entity: 'card', ids: [card.id] }] },
      ]),
    ).toBe(2);
    expect(people.list().map((person) => person.name)).toEqual(['Me', longName]);
    expect(cards.get(other.id)?.profileId).not.toBe('me');
  });
});
