import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import type { BankAccountSummary, CardSummary, DocumentRecord, LoginSummary } from '@/interfaces';

import { ACCOUNT_TYPE_LABELS } from './bankAccount';
import { NETWORK_LABELS } from './cardNetwork';
import { hostOf, LOGIN_CATEGORY_LABELS } from './passwords';

export interface SearchHit<T> {
  item: T;
  /** Text shown as the result's subtitle, containing the match when possible. */
  context: string;
  score: number;
}

export interface SearchResults {
  accounts: SearchHit<BankAccountSummary>[];
  cards: SearchHit<CardSummary>[];
  documents: SearchHit<DocumentRecord>[];
  logins: SearchHit<LoginSummary>[];
}

const normalise = (value: string) => value.toLocaleLowerCase().trim();

/** Higher is better: whole-field match > prefix > word prefix > substring. */
function matchScore(field: string, query: string): number {
  const value = normalise(field);
  if (!value || !query) return 0;
  if (value === query) return 4;
  if (value.startsWith(query)) return 3;
  if (value.split(/[\s·,/-]+/).some((word) => word.startsWith(query))) return 2;
  return value.includes(query) ? 1 : 0;
}

function best(fields: (string | null | undefined)[], query: string) {
  let score = 0;
  let context = '';
  for (const field of fields) {
    if (!field) continue;
    const fieldScore = matchScore(field, query);
    if (fieldScore > score) {
      score = fieldScore;
      context = field;
    }
  }
  return { score, context };
}

/**
 * In-memory search over what the lists already hold (no full numbers: cards and
 * accounts match on last 4, documents on the last 4 of their number; never PINs or logins).
 */
export function searchVault(
  rawQuery: string,
  cards: CardSummary[],
  documents: DocumentRecord[],
  accounts: BankAccountSummary[] = [],
  logins: LoginSummary[] = [],
): SearchResults {
  const query = normalise(rawQuery);
  if (query.length === 0) return { accounts: [], cards: [], documents: [], logins: [] };

  const cardHits = cards.flatMap((card) => {
    const { score, context } = best(
      [card.nickname, card.issuer, card.last4, card.holderName, NETWORK_LABELS[card.network]],
      query,
    );
    if (score === 0) return [];
    const subtitle = `${card.issuer} · •••• ${card.last4}`;
    return [{ item: card, score, context: context === card.nickname ? subtitle : context }];
  });

  const documentHits = documents.flatMap((document) => {
    const spec = DOCUMENT_TYPES[document.type];
    const last4 = document.number ? document.number.slice(-4) : null;
    const { score, context } = best(
      [
        document.title,
        spec.label,
        spec.shortLabel,
        document.holderName,
        document.issuer,
        last4,
        ...Object.values(document.fields).filter((value) => !/\d{5,}/.test(value)),
      ],
      query,
    );
    if (score === 0) return [];
    const subtitle = last4 ? `${spec.label} · •••• ${last4}` : spec.label;
    return [
      {
        item: document,
        score,
        context: context === document.title || context === last4 ? subtitle : context,
      },
    ];
  });

  const accountHits = accounts.flatMap((account) => {
    const type = ACCOUNT_TYPE_LABELS[account.accountType];
    const { score, context } = best(
      [account.nickname, account.bank, account.last4, account.holderName, account.upiId, type],
      query,
    );
    if (score === 0) return [];
    const subtitle = `${account.bank} · ${type} · •••• ${account.last4}`;
    // Bare type or last 4 says little on its own; show the full line instead.
    const plain = [account.nickname, type, account.last4].includes(context);
    return [{ item: account, score, context: plain ? subtitle : context }];
  });

  // Site, address and username only — never passwords or notes.
  const loginHits = logins.flatMap((login) => {
    const host = hostOf(login.url);
    const { score, context } = best(
      [login.title, host, login.username, LOGIN_CATEGORY_LABELS[login.category]],
      query,
    );
    if (score === 0) return [];
    const subtitle = login.username || host || LOGIN_CATEGORY_LABELS[login.category];
    return [{ item: login, score, context: context === login.title ? subtitle : context }];
  });

  const byScore = <T>(a: SearchHit<T>, b: SearchHit<T>) => b.score - a.score;
  return {
    accounts: accountHits.sort(byScore),
    cards: cardHits.sort(byScore),
    documents: documentHits.sort(byScore),
    logins: loginHits.sort(byScore),
  };
}

/** Recent searches never keep anything that looks like a number. */
export function isStorableSearch(query: string): boolean {
  const trimmed = query.trim();
  return trimmed.length >= 2 && trimmed.length <= 40 && !/\d/.test(trimmed);
}

/** Splits `text` around the first case-insensitive match, for highlighting. */
export function splitMatch(text: string, rawQuery: string): [string, string, string] | null {
  const query = rawQuery.trim();
  if (!query) return null;
  const index = text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (index < 0) return null;
  return [
    text.slice(0, index),
    text.slice(index, index + query.length),
    text.slice(index + query.length),
  ];
}
