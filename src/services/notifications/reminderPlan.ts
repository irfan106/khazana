import type { EntityType, ReminderKind, ReminderRepeat } from '../../interfaces';
import { formatMoney } from '../../utils/money';

/**
 * Which reminders should exist right now (PLAN §8.11). Pure: the scheduler diffs this
 * against stored rows. Notification text never contains card or ID numbers.
 */

export interface ReminderPreferences {
  /** Bill due dates and spend targets before the card year renews. */
  bills: boolean;
  cardExpiry: boolean;
  documentExpiry: boolean;
  /** Days before the due day to remind about a bill. */
  billLeadDays: number;
}

export interface PlanCard {
  id: string;
  nickname: string;
  issuer: string;
  dueDay: number | null;
  expMonth: number;
  expYear: number;
  /** Month the card year renews, 1–12. */
  renewalMonth?: number | null;
  /** A family member's name when it isn't the phone owner's card. */
  ownerName?: string | null;
}

export interface PlanMilestone {
  cardId: string;
  title: string;
  target: number;
  spent: number;
}

export interface PlanDocument {
  id: string;
  title: string;
  expiresOn: string | null;
  /** A family member's name when it isn't the phone owner's document. */
  ownerName?: string | null;
}

export interface PlannedReminder {
  /** Stable identity: one row per entity + kind + lead. */
  key: string;
  entityType: EntityType;
  entityId: string;
  kind: ReminderKind;
  leadDays: number;
  /** Next firing time (ISO). Monthly reminders keep repeating on `monthlyDay`. */
  fireAt: string;
  repeat: ReminderRepeat;
  monthlyDay: number | null;
  title: string;
  body: string;
}

export const REMINDER_HOUR = 9;
export const DOCUMENT_LEADS = [90, 30, 7];
const CARD_EXPIRY_LEAD = 30;
export const MILESTONE_LEAD = 30;
/** Monthly triggers must exist in every month. */
const MAX_MONTHLY_DAY = 28;

export const reminderKey = (
  entityType: EntityType,
  entityId: string,
  kind: ReminderKind,
  leadDays: number,
) => `${entityType}:${entityId}:${kind}:${leadDays}`;

function ordinal(day: number): string {
  const suffix =
    day % 100 >= 11 && day % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th');
  return `${day}${suffix}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const atReminderHour = (year: number, monthIndex: number, day: number) =>
  new Date(year, monthIndex, day, REMINDER_HOUR, 0, 0, 0);

/** Day of month to fire a bill reminder `lead` days before `dueDay` (wraps into the previous month). */
export function billReminderDay(dueDay: number, lead: number): number {
  let day = dueDay - lead;
  if (day < 1) day += 30;
  return Math.min(Math.max(day, 1), MAX_MONTHLY_DAY);
}

function nextMonthlyOccurrence(day: number, now: Date): Date {
  const thisMonth = atReminderHour(now.getFullYear(), now.getMonth(), day);
  return thisMonth > now ? thisMonth : atReminderHour(now.getFullYear(), now.getMonth() + 1, day);
}

function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return atReminderHour(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function minusDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() - days);
  return copy;
}

/** "Priya's", or nothing for the phone owner's own things. */
const ownerPrefix = (ownerName: string | null | undefined) => {
  const name = ownerName?.trim();
  if (!name) return '';
  return name.endsWith('s') ? `${name}' ` : `${name}'s `;
};

const cardName = (card: PlanCard) =>
  `${ownerPrefix(card.ownerName)}${card.nickname.trim() || card.issuer}`;

/** Next reminder `MILESTONE_LEAD` days before the card year renews on the 1st of `month`. */
export function milestoneReminderDate(month: number, now: Date): Date {
  for (let year = now.getFullYear(); ; year++) {
    const fireAt = minusDays(atReminderHour(year, month - 1, 1), MILESTONE_LEAD);
    if (fireAt > now) return fireAt;
  }
}

export function planReminders(
  cards: PlanCard[],
  documents: PlanDocument[],
  preferences: ReminderPreferences,
  now = new Date(),
  milestones: PlanMilestone[] = [],
): PlannedReminder[] {
  const planned: PlannedReminder[] = [];

  for (const card of cards) {
    const name = cardName(card);

    // One reminder per card for spend targets still short when the year is nearly up.
    const open = milestones.filter((m) => m.cardId === card.id && m.spent < m.target);
    if (preferences.bills && card.renewalMonth && open.length > 0) {
      const only = open.length === 1 ? open[0]! : null;
      planned.push({
        key: reminderKey('card', card.id, 'milestone', MILESTONE_LEAD),
        entityType: 'card',
        entityId: card.id,
        kind: 'milestone',
        leadDays: MILESTONE_LEAD,
        fireAt: milestoneReminderDate(card.renewalMonth, now).toISOString(),
        repeat: 'none',
        monthlyDay: null,
        title: only
          ? `${name}: ${formatMoney(only.target - only.spent)} more for ${only.title}`
          : `${name}: ${open.length} spend targets not reached yet`,
        body: `Your card year renews in ${MONTHS[card.renewalMonth - 1]}. Spend before then to reach the target.`,
      });
    }

    if (preferences.bills && card.dueDay) {
      const lead = preferences.billLeadDays;
      const day = billReminderDay(card.dueDay, lead);
      planned.push({
        key: reminderKey('card', card.id, 'bill_due', lead),
        entityType: 'card',
        entityId: card.id,
        kind: 'bill_due',
        leadDays: lead,
        fireAt: nextMonthlyOccurrence(day, now).toISOString(),
        repeat: 'monthly',
        monthlyDay: day,
        title: `${name} bill due on the ${ordinal(card.dueDay)}`,
        body:
          lead === 0
            ? 'Due today. Pay now to avoid late fees.'
            : `Due in ${lead} day${lead === 1 ? '' : 's'}. Pay before then to avoid late fees.`,
      });
    }

    if (preferences.cardExpiry) {
      const fireAt = minusDays(
        atReminderHour(card.expYear, card.expMonth - 1, 1),
        CARD_EXPIRY_LEAD,
      );
      if (fireAt > now) {
        planned.push({
          key: reminderKey('card', card.id, 'card_expiry', CARD_EXPIRY_LEAD),
          entityType: 'card',
          entityId: card.id,
          kind: 'card_expiry',
          leadDays: CARD_EXPIRY_LEAD,
          fireAt: fireAt.toISOString(),
          repeat: 'none',
          monthlyDay: null,
          title: `${name} expires soon`,
          body: `Valid through ${MONTHS[card.expMonth - 1]} ${card.expYear}. Check that a replacement is on its way.`,
        });
      }
    }
  }

  if (preferences.documentExpiry) {
    for (const document of documents) {
      const expires = document.expiresOn ? parseIsoDate(document.expiresOn) : null;
      if (!expires) continue;
      for (const lead of DOCUMENT_LEADS) {
        const fireAt = minusDays(expires, lead);
        if (fireAt <= now) continue;
        planned.push({
          key: reminderKey('document', document.id, 'doc_expiry', lead),
          entityType: 'document',
          entityId: document.id,
          kind: 'doc_expiry',
          leadDays: lead,
          fireAt: fireAt.toISOString(),
          repeat: 'none',
          monthlyDay: null,
          title: `${ownerPrefix(document.ownerName)}${document.title} expires in ${lead} days`,
          body: `Expires on ${expires.getDate()} ${MONTHS[expires.getMonth()]} ${expires.getFullYear()}. Start the renewal early.`,
        });
      }
    }
  }

  return planned.sort((a, b) => a.fireAt.localeCompare(b.fireAt));
}
