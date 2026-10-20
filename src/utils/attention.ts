import type { CardSummary, DocumentRecord, DocumentType } from '@/interfaces';

import { daysUntil } from './dates';

export type AttentionKind = 'bill' | 'card' | 'document';

export interface AttentionItem {
  key: string;
  kind: AttentionKind;
  entityId: string;
  /** Only for documents, to pick the icon. */
  documentType?: DocumentType;
  title: string;
  /** Days until it happens; negative once it has passed. */
  days: number;
  /** Short status, e.g. "due in 2d", "expired 4d ago". */
  status: string;
}

/** Bills due within this many days are listed. */
export const BILL_WINDOW_DAYS = 7;
/** Card / document expiries within this many days (or already past) are listed. */
export const EXPIRY_WINDOW_DAYS = 30;

const MS_PER_DAY = 86_400_000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Next date (today or later) falling on `day` of the month, clamped to short months. */
export function nextDueDate(day: number, now = new Date()): Date {
  const today = startOfDay(now);
  const onMonth = (year: number, month: number) => {
    const last = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(day, last));
  };
  const thisMonth = onMonth(today.getFullYear(), today.getMonth());
  return thisMonth >= today ? thisMonth : onMonth(today.getFullYear(), today.getMonth() + 1);
}

function wholeDays(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY);
}

function dueStatus(days: number): string {
  if (days === 0) return 'due today';
  if (days === 1) return 'due tomorrow';
  return `due in ${days}d`;
}

function expiryText(days: number): string {
  if (days < 0) return `expired ${-days}d ago`;
  if (days === 0) return 'expires today';
  return `expires in ${days}d`;
}

/**
 * Everything that needs the user soon, most urgent first: bills due within a week,
 * and cards or documents that have expired or expire within a month.
 */
export function attentionItems(
  cards: CardSummary[],
  documents: DocumentRecord[],
  now = new Date(),
): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const card of cards) {
    const name = card.nickname || card.issuer;
    if (card.dueDay) {
      const days = wholeDays(now, nextDueDate(card.dueDay, now));
      if (days <= BILL_WINDOW_DAYS) {
        items.push({
          key: `bill:${card.id}`,
          kind: 'bill',
          entityId: card.id,
          title: `${name} bill`,
          days,
          status: dueStatus(days),
        });
      }
    }
    // Cards are valid through the last day of their expiry month.
    const lastValid = new Date(card.expYear, card.expMonth, 0);
    const expiryDays = wholeDays(now, lastValid);
    if (expiryDays <= EXPIRY_WINDOW_DAYS) {
      items.push({
        key: `card:${card.id}`,
        kind: 'card',
        entityId: card.id,
        title: `${name} ••${card.last4}`,
        days: expiryDays,
        status: expiryText(expiryDays),
      });
    }
  }

  for (const document of documents) {
    if (!document.expiresOn) continue;
    const days = daysUntil(document.expiresOn, now);
    if (days > EXPIRY_WINDOW_DAYS) continue;
    items.push({
      key: `document:${document.id}`,
      kind: 'document',
      entityId: document.id,
      documentType: document.type,
      title: document.title,
      days,
      status: expiryText(days),
    });
  }

  // Due or expiring soonest first; things already past go after what's still coming
  // (most recently passed first), so an upcoming bill isn't buried under old expiries.
  return items.sort((a, b) => {
    const aPast = a.days < 0;
    const bPast = b.days < 0;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return aPast ? b.days - a.days : a.days - b.days;
  });
}
