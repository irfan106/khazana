import type { EntityId, ISODateString, MinorUnits, Timestamps } from './common';

export type BenefitCategory =
  | 'online'
  | 'dining'
  | 'travel'
  | 'fuel'
  | 'groceries'
  | 'entertainment'
  | 'utilities'
  | 'upi'
  | 'lounge'
  | 'other';

/** One perk of a card, e.g. "5% back on Flipkart" or "4 lounge visits a quarter". */
export interface CardBenefit extends Timestamps {
  id: EntityId;
  cardId: EntityId;
  category: BenefitCategory;
  /** A specific merchant, when the perk only applies there. */
  merchant: string | null;
  /** Value back as a percentage, used to rank cards. Null when it isn't a rate. */
  rewardRate: number | null;
  description: string;
}

export interface NewBenefitInput {
  cardId: EntityId;
  category: BenefitCategory;
  merchant?: string | null;
  rewardRate?: number | null;
  description: string;
}

export type BenefitUpdate = Partial<Omit<NewBenefitInput, 'cardId'>>;

/** A spend target for the card year, e.g. "Spend ₹2,00,000 to waive the annual fee". */
export interface CardMilestone extends Timestamps {
  id: EntityId;
  cardId: EntityId;
  title: string;
  target: MinorUnits;
  spent: MinorUnits;
  /** When `spent` was last reset, so a new card year can start from zero. */
  periodStart: ISODateString;
}

export interface NewMilestoneInput {
  cardId: EntityId;
  title: string;
  target: MinorUnits;
  spent?: MinorUnits;
}

export type MilestoneUpdate = Partial<Pick<CardMilestone, 'title' | 'target' | 'spent'>>;
