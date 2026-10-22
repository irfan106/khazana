import type { Profile } from '@/interfaces';

const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'shri', 'smt', 'kumari', 'master']);

/** Name words, lowercased, without titles or punctuation. */
export function nameTokens(name: string | null | undefined): string[] {
  return (name ?? '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word && !TITLES.has(word));
}

/** "R" matches "Ravi"; full words must be equal. */
const wordMatches = (a: string, b: string) =>
  a === b || (a.length === 1 && b.startsWith(a)) || (b.length === 1 && a.startsWith(b));

/**
 * Do two printed names belong to the same person? Every word of the shorter name
 * has to match a word of the longer one (initials match their word), and they
 * must share at least one full word: "PRIYA S NAIR" = "Priya Nair",
 * "A KUMAR" = "Arun Kumar", but "Priya Nair" ≠ "Priya Menon".
 */
export function sameName(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = nameTokens(a);
  const right = nameTokens(b);
  if (left.length === 0 || right.length === 0) return false;
  if (left.join(' ') === right.join(' ')) return true;
  const [short, long] = left.length <= right.length ? [left, right] : [right, left];
  const shared = short.some((word) => word.length > 1 && long.includes(word));
  return shared && short.every((word) => long.some((other) => wordMatches(word, other)));
}

/** "PRIYA S NAIR" → "Priya S Nair". */
export function displayName(name: string): string {
  return nameTokens(name)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ');
}

/** Up to two initials for a badge: "Priya Nair" → "PN", "Me" → "M". */
export function initials(name: string): string {
  const words = nameTokens(name);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');
}

/** The person a printed name belongs to, if one of them has that name. */
export function profileForName(
  holderName: string | null | undefined,
  profiles: Profile[],
): Profile | undefined {
  return profiles.find((profile) => sameName(profile.name, holderName));
}

export interface NamedItem {
  entity: 'card' | 'document' | 'account' | 'login';
  id: string;
  title: string;
  holderName: string | null;
}

export interface NameGroup {
  /** The fullest spelling seen, tidied up. */
  name: string;
  items: NamedItem[];
}

/**
 * Items grouped by the person named on them, biggest group first. Names that
 * are the same person ("A KUMAR", "Arun Kumar") end up together; items with no
 * name are left out.
 */
export function groupByName(items: NamedItem[]): NameGroup[] {
  const groups: { names: string[]; items: NamedItem[] }[] = [];
  for (const item of items) {
    if (nameTokens(item.holderName).length === 0) continue;
    const group = groups.find((existing) =>
      existing.names.some((name) => sameName(name, item.holderName)),
    );
    if (group) {
      group.items.push(item);
      if (!group.names.includes(item.holderName!)) group.names.push(item.holderName!);
    } else {
      groups.push({ names: [item.holderName!], items: [item] });
    }
  }
  return groups
    .map((group) => ({
      // The spelling with the most words reads best ("Priya S Nair" over "Priya").
      name: displayName(
        [...group.names].sort(
          (a, b) => nameTokens(b).length - nameTokens(a).length || b.length - a.length,
        )[0]!,
      ),
      items: group.items,
    }))
    .sort((a, b) => b.items.length - a.items.length);
}

/** A name with at least one full word ("J" or "A K" alone can't tell people apart). */
export function isUsableName(name: string | null | undefined): boolean {
  return nameTokens(name).some((word) => word.length > 1);
}
