import type { EntityId, Timestamps } from './common';

export type ProfileRelation = 'self' | 'spouse' | 'parent' | 'child' | 'sibling' | 'other';

/** A person whose cards and documents are kept here. "Me" always exists. */
export interface Profile extends Timestamps {
  id: EntityId;
  name: string;
  relation: ProfileRelation;
  /** Accent for the person's initial badge. */
  color: string;
  sortOrder: number;
}

export interface NewProfileInput {
  name: string;
  relation: ProfileRelation;
  color?: string;
}

export type ProfileUpdate = Partial<NewProfileInput>;

/** The phone owner's profile; every item without another owner belongs here. */
export const ME_PROFILE_ID = 'me';
