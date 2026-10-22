import {
  billReminderDay,
  planReminders,
  type PlanCard,
  type ReminderPreferences,
} from '../reminderPlan';

const prefs: ReminderPreferences = {
  bills: true,
  cardExpiry: true,
  documentExpiry: true,
  billLeadDays: 3,
};

const card: PlanCard = {
  id: 'c1',
  nickname: 'Regalia',
  issuer: 'HDFC Bank',
  dueDay: 15,
  expMonth: 9,
  expYear: 2032,
};

const now = new Date(2026, 9, 1, 12, 0); // 1 Oct 2026, noon local

describe('planReminders', () => {
  it('plans a monthly bill reminder before the due day', () => {
    const [bill] = planReminders([card], [], { ...prefs, cardExpiry: false }, now);
    expect(bill).toMatchObject({
      kind: 'bill_due',
      repeat: 'monthly',
      monthlyDay: 12,
      title: 'Regalia bill due on the 15th',
    });
    expect(new Date(bill!.fireAt)).toEqual(new Date(2026, 9, 12, 9, 0));
  });

  it('rolls to next month once this month has passed', () => {
    const [bill] = planReminders(
      [{ ...card, dueDay: 2 }],
      [],
      { ...prefs, cardExpiry: false },
      now,
    );
    // 2nd − 3 days wraps to the 29th → capped to the 28th; Oct 28 is still ahead.
    expect(bill!.monthlyDay).toBe(28);
    expect(new Date(bill!.fireAt)).toEqual(new Date(2026, 9, 28, 9, 0));

    const late = planReminders(
      [{ ...card, dueDay: 3 }],
      [],
      { ...prefs, cardExpiry: false },
      new Date(2026, 9, 28, 10),
    );
    expect(new Date(late[0]!.fireAt)).toEqual(new Date(2026, 10, 28, 9, 0));
  });

  it('clamps monthly days into 1…28', () => {
    expect(billReminderDay(31, 0)).toBe(28);
    expect(billReminderDay(5, 3)).toBe(2);
    expect(billReminderDay(1, 1)).toBe(28);
  });

  it('reminds 30 days before a card expiry month, only if still ahead', () => {
    const plan = planReminders(
      [{ ...card, dueDay: null, expMonth: 12, expYear: 2026 }],
      [],
      prefs,
      now,
    );
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ kind: 'card_expiry', title: 'Regalia expires soon' });
    expect(new Date(plan[0]!.fireAt)).toEqual(new Date(2026, 10, 1, 9, 0));

    const tooLate = planReminders(
      [{ ...card, dueDay: null, expMonth: 10, expYear: 2026 }],
      [],
      prefs,
      now,
    );
    expect(tooLate).toHaveLength(0);
  });

  it('plans 90/30/7-day document reminders, skipping past ones', () => {
    const plan = planReminders(
      [],
      [{ id: 'd1', title: 'Passport', expiresOn: '2026-11-15' }],
      prefs,
      now,
    );
    expect(plan.map((r) => r.leadDays)).toEqual([30, 7]);
    expect(plan[0]!.title).toBe('Passport expires in 30 days');
    expect(plan[0]!.body).toContain('15 Nov 2026');
  });

  it('respects category switches and never includes numbers', () => {
    expect(planReminders([card], [], { ...prefs, bills: false, cardExpiry: false }, now)).toEqual(
      [],
    );
    const text = JSON.stringify(planReminders([card], [], prefs, now));
    expect(text).not.toMatch(/\d{4}\s?\d{4}/);
  });

  it('falls back to the issuer name', () => {
    const [bill] = planReminders(
      [{ ...card, nickname: ' ' }],
      [],
      { ...prefs, cardExpiry: false },
      now,
    );
    expect(bill!.title).toBe('HDFC Bank bill due on the 15th');
  });
});

describe('spend target reminders', () => {
  const only = { ...prefs, cardExpiry: false };
  const noBill = { ...card, dueDay: null, renewalMonth: 3 };
  const target = {
    cardId: 'c1',
    title: 'Annual fee waiver',
    target: 200_000_00,
    spent: 150_000_00,
  };

  it('reminds 30 days before the card year renews when a target is short', () => {
    const [reminder] = planReminders([noBill], [], only, now, [target]);
    expect(reminder).toMatchObject({ kind: 'milestone', entityId: 'c1' });
    expect(reminder!.title).toMatch(/^Regalia: .*50,000 more for Annual fee waiver$/);
    // 1 Mar 2027 minus 30 days.
    expect(new Date(reminder!.fireAt)).toEqual(new Date(2027, 0, 30, 9, 0));
  });

  it('skips cards without a renewal month and targets already reached', () => {
    expect(planReminders([{ ...noBill, renewalMonth: null }], [], only, now, [target])).toEqual([]);
    expect(planReminders([noBill], [], only, now, [{ ...target, spent: target.target }])).toEqual(
      [],
    );
  });

  it('sums up several open targets in one reminder', () => {
    const [reminder] = planReminders([noBill], [], only, now, [
      target,
      { ...target, title: 'Bonus' },
    ]);
    expect(reminder!.title).toBe('Regalia: 2 spend targets not reached yet');
  });
});

describe('family members', () => {
  it("says whose bill or document it is when it isn't yours", () => {
    const now = new Date(2026, 0, 10);
    const plan = planReminders(
      [
        {
          id: 'c',
          nickname: 'Millennia',
          issuer: 'HDFC Bank',
          dueDay: 20,
          expMonth: 1,
          expYear: 2031,
          ownerName: 'Priya',
        },
      ],
      [{ id: 'd', title: 'Passport', expiresOn: '2026-02-01', ownerName: 'Ravi Das' }],
      { ...prefs },
      now,
    );
    const titles = plan.map((item) => item.title);
    expect(titles).toContain("Priya's Millennia bill due on the 20th");
    expect(titles).toContain("Ravi Das' Passport expires in 7 days");
  });
});
