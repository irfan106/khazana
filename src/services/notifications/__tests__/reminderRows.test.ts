/**
 * @jest-environment node
 */
import { planReminders, type ReminderPreferences } from '@/services/notifications/reminderPlan';
import { reconcileReminderRows } from '@/services/notifications/reminderRows';
import { createReminderRepository } from '@/services/repositories/reminderRepository';

import { createTestDatabase } from '../../../../jest/testDatabase';

const prefs: ReminderPreferences = {
  bills: true,
  cardExpiry: false,
  documentExpiry: true,
  billLeadDays: 3,
};
const now = new Date(2026, 9, 1, 12);
const card = {
  id: 'c1',
  nickname: 'Regalia',
  issuer: 'HDFC',
  dueDay: 15,
  expMonth: 9,
  expYear: 2032,
};
const passport = { id: 'd1', title: 'Passport', expiresOn: '2027-06-30' };

let testDb: ReturnType<typeof createTestDatabase>;
beforeEach(() => {
  testDb = createTestDatabase();
});
afterEach(() => testDb.close());

describe('reconcileReminderRows', () => {
  it('creates rows for the plan and is idempotent', () => {
    const repo = createReminderRepository(testDb.db);
    const plan = planReminders([card], [passport], prefs, now);
    const first = reconcileReminderRows(repo, plan);
    expect(first).toHaveLength(4); // bill + 90/30/7
    const second = reconcileReminderRows(repo, plan);
    expect(second.map((item) => item.id)).toEqual(first.map((item) => item.id));
    expect(repo.list()).toHaveLength(4);
  });

  it('keeps a turned-off reminder off and drops ones that no longer apply', () => {
    const repo = createReminderRepository(testDb.db);
    const [bill] = reconcileReminderRows(repo, planReminders([card], [passport], prefs, now));
    repo.update(bill!.id, { enabled: false });

    const later = reconcileReminderRows(repo, planReminders([card], [], prefs, now));
    expect(later).toHaveLength(1);
    expect(later[0]).toMatchObject({ id: bill!.id, enabled: false });
    expect(repo.list()).toHaveLength(1);
  });

  it('moves the fire time when the due day changes, as a new reminder', () => {
    const repo = createReminderRepository(testDb.db);
    reconcileReminderRows(repo, planReminders([card], [], prefs, now));
    const [moved] = reconcileReminderRows(
      repo,
      planReminders([{ ...card, dueDay: 20 }], [], prefs, now),
    );
    expect(new Date(moved!.fireAt)).toEqual(new Date(2026, 9, 17, 9));
    expect(repo.list()).toHaveLength(1);
  });
});
