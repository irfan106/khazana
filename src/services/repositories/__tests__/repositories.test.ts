/**
 * @jest-environment node
 */
import type { NewCardInput } from '@/interfaces';
import { createCardRepository } from '@/services/repositories/cardRepository';
import { createDocumentRepository } from '@/services/repositories/documentRepository';
import { createReminderRepository } from '@/services/repositories/reminderRepository';
import { createTagRepository } from '@/services/repositories/tagRepository';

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
