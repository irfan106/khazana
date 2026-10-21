import type { CardBenefit, CardSummary } from '@/interfaces';

import {
  bestCardsFor,
  categoriesWithBenefits,
  formatRate,
  milestoneProgress,
  monthsUntilRenewal,
} from '../benefits';

const card = (id: string, extra: Partial<CardSummary> = {}) =>
  ({ id, nickname: id, isFrozen: false, isFavorite: false, ...extra }) as CardSummary;

const perk = (cardId: string, extra: Partial<CardBenefit>): CardBenefit => ({
  id: `${cardId}-${extra.category ?? 'online'}-${extra.merchant ?? ''}`,
  cardId,
  category: 'online',
  merchant: null,
  rewardRate: null,
  description: 'perk',
  createdAt: '',
  updatedAt: '',
  ...extra,
});

describe('bestCardsFor', () => {
  it('ranks by rate, general perks before merchant-only ones, then favourites', () => {
    const cards = [card('a'), card('b', { isFavorite: true }), card('c'), card('d')];
    const benefits = [
      perk('a', { rewardRate: 5, merchant: 'Flipkart' }),
      perk('b', { rewardRate: 2 }),
      perk('c', { rewardRate: 5 }),
      perk('d', { rewardRate: 2 }),
      perk('a', { category: 'dining', rewardRate: 10 }),
    ];
    expect(bestCardsFor('online', cards, benefits).map((pick) => pick.card.id)).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('puts perks without a rate last and leaves frozen cards out', () => {
    const cards = [card('a'), card('b', { isFrozen: true }), card('c')];
    const benefits = [
      perk('a', { category: 'lounge' }),
      perk('b', { category: 'lounge', rewardRate: 9 }),
      perk('c', { category: 'lounge', rewardRate: 1 }),
    ];
    expect(bestCardsFor('lounge', cards, benefits).map((pick) => pick.card.id)).toEqual(['c', 'a']);
    expect(categoriesWithBenefits(cards, benefits)).toEqual(['lounge']);
  });
});

describe('benefit helpers', () => {
  it('formats rates', () => {
    expect(formatRate(5)).toBe('5%');
    expect(formatRate(2.5)).toBe('2.5%');
    expect(formatRate(null)).toBeNull();
  });

  it('tracks milestone progress', () => {
    expect(milestoneProgress({ target: 100, spent: 25 })).toEqual({
      ratio: 0.25,
      remaining: 75,
      done: false,
    });
    expect(milestoneProgress({ target: 100, spent: 150 })).toMatchObject({ ratio: 1, done: true });
  });

  it('counts months until renewal', () => {
    const october = new Date(2026, 9, 21);
    expect(monthsUntilRenewal(10, october)).toBe(0);
    expect(monthsUntilRenewal(3, october)).toBe(5);
    expect(monthsUntilRenewal(9, october)).toBe(11);
  });
});
