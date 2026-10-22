import type {
  BankAccountSummary,
  CardSummary,
  DocumentRecord,
  DocumentType,
  LoginSummary,
} from '@/interfaces';

import { daysUntil, formatLongDate } from './dates';
import { hostOf } from './passwords';
import { sameName } from './people';

export type TidyEntity = 'card' | 'document' | 'account' | 'login';

export type TidyKind = 'duplicate' | 'old-card' | 'old-document' | 'no-scan';

/** One saved item a suggestion is about. */
export interface TidyMember {
  entity: TidyEntity;
  id: string;
  title: string;
  /** e.g. "Added 12 Mar 2026", "Expired Jan 2025". */
  detail: string;
  documentType?: DocumentType;
}

export interface TidySuggestion {
  /** Stable while the same items are involved; used to remember "ignore". */
  key: string;
  kind: TidyKind;
  title: string;
  body: string;
  members: TidyMember[];
}

export interface TidyInput {
  cards: CardSummary[];
  documents: DocumentRecord[];
  accounts: BankAccountSummary[];
  logins: LoginSummary[];
  /** Ids of documents that have at least one scan, photo or PDF. */
  documentsWithFiles: Set<string>;
  /** Keys the user chose to ignore. */
  ignored: Set<string>;
}

/** Cards expired longer than this are worth removing. */
export const OLD_CARD_DAYS = 30;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const clean = (text: string | null | undefined) =>
  (text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const alnum = (text: string | null | undefined) =>
  (text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const added = (iso: string) => `Added ${formatLongDate(iso.slice(0, 10))}`;

/** Groups of two or more items sharing a non-empty key. */
function groups<T>(items: T[], keyOf: (item: T) => string | null): T[][] {
  const byKey = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (!key) continue;
    byKey.set(key, [...(byKey.get(key) ?? []), item]);
  }
  return [...byKey.values()].filter((group) => group.length > 1);
}

const groupKey = (prefix: string, ids: string[]) => `${prefix}:${[...ids].sort().join(',')}`;

/** Last day a card works: the end of its expiry month. */
function cardDaysLeft(card: CardSummary, now: Date): number {
  const last = new Date(card.expYear, card.expMonth, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((last.getTime() - today.getTime()) / 86_400_000);
}

const cardExpiry = (card: CardSummary) => `${MONTHS[card.expMonth - 1]} ${card.expYear}`;
const cardName = (card: CardSummary) => `${card.nickname || card.issuer} ••${card.last4}`;

/**
 * Things worth tidying, most useful first: items saved twice, cards long expired,
 * expired documents a newer copy has replaced, and documents with no scan.
 */
export function tidySuggestions(input: TidyInput, now = new Date()): TidySuggestion[] {
  const suggestions: TidySuggestion[] = [];

  // Same card twice: last 4, expiry and network all match.
  for (const group of groups(input.cards, (card) =>
    card.last4 ? `${card.last4}|${card.expMonth}/${card.expYear}|${card.network}` : null,
  )) {
    suggestions.push({
      key: groupKey(
        'dup-card',
        group.map((card) => card.id),
      ),
      kind: 'duplicate',
      title: `${cardName(group[0]!)} is saved ${group.length} times`,
      body: 'Same last 4 digits, expiry and network. Keep one and delete the rest.',
      members: group.map((card) => ({
        entity: 'card',
        id: card.id,
        title: cardName(card),
        detail: added(card.createdAt),
      })),
    });
  }

  for (const group of groups(input.documents, (doc) => {
    const number = alnum(doc.number);
    return number.length >= 4 ? `${doc.type}|${number}` : null;
  })) {
    suggestions.push({
      key: groupKey(
        'dup-document',
        group.map((doc) => doc.id),
      ),
      kind: 'duplicate',
      title: `${group[0]!.title} is saved ${group.length} times`,
      body: 'Same document number. Keep the one with the best scan.',
      members: group.map((doc) => ({
        entity: 'document',
        id: doc.id,
        title: doc.title,
        detail: `${input.documentsWithFiles.has(doc.id) ? 'Has a scan' : 'No scan'} · ${added(doc.createdAt)}`,
        documentType: doc.type,
      })),
    });
  }

  for (const group of groups(input.accounts, (account) =>
    account.last4 ? `${clean(account.bank)}|${account.last4}` : null,
  )) {
    suggestions.push({
      key: groupKey(
        'dup-account',
        group.map((account) => account.id),
      ),
      kind: 'duplicate',
      title: `${group[0]!.bank} ••${group[0]!.last4} is saved ${group.length} times`,
      body: 'Same bank and account number ending. Keep one.',
      members: group.map((account) => ({
        entity: 'account',
        id: account.id,
        title: `${account.nickname} ••${account.last4}`,
        detail: added(account.createdAt),
      })),
    });
  }

  for (const group of groups(input.logins, (login) => {
    const site = hostOf(login.url) ?? clean(login.title);
    const user = clean(login.username);
    return site && user ? `${site}|${user}` : null;
  })) {
    suggestions.push({
      key: groupKey(
        'dup-login',
        group.map((login) => login.id),
      ),
      kind: 'duplicate',
      title: `${group[0]!.title} login is saved ${group.length} times`,
      body: `Same site and username (${group[0]!.username}). Keep the one with the current password.`,
      members: group.map((login) => ({
        entity: 'login',
        id: login.id,
        title: login.title,
        detail: `Password changed ${formatLongDate(login.passwordChangedAt.slice(0, 10))}`,
      })),
    });
  }

  for (const card of input.cards) {
    if (cardDaysLeft(card, now) >= -OLD_CARD_DAYS) continue;
    suggestions.push({
      key: `old-card:${card.id}`,
      kind: 'old-card',
      title: `${cardName(card)} expired ${cardExpiry(card)}`,
      body: 'Delete it if you already have the new one.',
      members: [
        {
          entity: 'card',
          id: card.id,
          title: cardName(card),
          detail: `Expired ${cardExpiry(card)}`,
        },
      ],
    });
  }

  // An expired document is stale only once a newer one of the same kind, for the same person, exists.
  for (const doc of input.documents) {
    if (!doc.expiresOn || daysUntil(doc.expiresOn, now) >= 0) continue;
    const newer = input.documents.find(
      (other) =>
        other.id !== doc.id &&
        other.type === doc.type &&
        other.profileId === doc.profileId &&
        (!other.holderName || !doc.holderName || sameName(other.holderName, doc.holderName)) &&
        (!other.expiresOn || other.expiresOn > doc.expiresOn!),
    );
    if (!newer) continue;
    suggestions.push({
      key: `old-document:${doc.id}`,
      kind: 'old-document',
      title: `Old ${doc.title}`,
      body: `Expired ${formatLongDate(doc.expiresOn)}, and “${newer.title}” replaces it.`,
      members: [
        {
          entity: 'document',
          id: doc.id,
          title: doc.title,
          detail: `Expired ${formatLongDate(doc.expiresOn)}`,
          documentType: doc.type,
        },
      ],
    });
  }

  for (const doc of input.documents) {
    if (input.documentsWithFiles.has(doc.id)) continue;
    suggestions.push({
      key: `no-scan:${doc.id}`,
      kind: 'no-scan',
      title: `${doc.title} has no scan`,
      body: 'Add a photo or PDF so you can show or share it.',
      members: [
        {
          entity: 'document',
          id: doc.id,
          title: doc.title,
          detail: added(doc.createdAt),
          documentType: doc.type,
        },
      ],
    });
  }

  return suggestions.filter((suggestion) => !input.ignored.has(suggestion.key));
}
