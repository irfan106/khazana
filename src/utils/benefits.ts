import type { BenefitCategory, CardBenefit, CardMilestone, CardSummary } from '@/interfaces';

export const BENEFIT_CATEGORIES: BenefitCategory[] = [
  'online',
  'dining',
  'travel',
  'fuel',
  'groceries',
  'entertainment',
  'utilities',
  'upi',
  'lounge',
  'other',
];

export const BENEFIT_CATEGORY_LABELS: Record<BenefitCategory, string> = {
  online: 'Online shopping',
  dining: 'Dining',
  travel: 'Travel',
  fuel: 'Fuel',
  groceries: 'Groceries',
  entertainment: 'Movies & OTT',
  utilities: 'Bills',
  upi: 'UPI',
  lounge: 'Lounges',
  other: 'Everything else',
};

export interface CardPick {
  card: CardSummary;
  benefit: CardBenefit;
}

/**
 * Cards to use for a category, best first: highest reward rate, then perks without a
 * rate, favourites breaking ties. Frozen cards are left out. Merchant-only perks come
 * after general ones at the same rate, since they don't apply everywhere.
 */
export function bestCardsFor(
  category: BenefitCategory,
  cards: CardSummary[],
  benefits: CardBenefit[],
): CardPick[] {
  const byId = new Map(cards.filter((card) => !card.isFrozen).map((card) => [card.id, card]));
  const picks = benefits.flatMap((benefit) => {
    const card = benefit.category === category ? byId.get(benefit.cardId) : undefined;
    return card ? [{ card, benefit }] : [];
  });
  return picks.sort(
    (a, b) =>
      (b.benefit.rewardRate ?? -1) - (a.benefit.rewardRate ?? -1) ||
      Number(a.benefit.merchant != null) - Number(b.benefit.merchant != null) ||
      Number(b.card.isFavorite) - Number(a.card.isFavorite),
  );
}

/** Categories that have at least one perk on a usable card, in the standard order. */
export function categoriesWithBenefits(cards: CardSummary[], benefits: CardBenefit[]) {
  return BENEFIT_CATEGORIES.filter((category) => bestCardsFor(category, cards, benefits).length);
}

/** "5%" / "2.5%"; null when the perk has no rate. */
export const formatRate = (rate: number | null) =>
  rate == null ? null : String(Number(rate.toFixed(2))) + '%';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Progress 0–1, how much is left, and whether it's done. */
export function milestoneProgress(milestone: Pick<CardMilestone, 'target' | 'spent'>) {
  const ratio = milestone.target > 0 ? Math.min(milestone.spent / milestone.target, 1) : 0;
  return {
    ratio,
    remaining: Math.max(milestone.target - milestone.spent, 0),
    done: milestone.spent >= milestone.target,
  };
}

/** Whole months until the card year renews on the 1st of `month` (0 = this month). */
export function monthsUntilRenewal(month: number, now = new Date()): number {
  return (month - 1 - now.getMonth() + 12) % 12;
}
