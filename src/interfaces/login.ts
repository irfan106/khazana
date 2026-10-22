import type { EntityId, ISODateString, Timestamps } from './common';

export type LoginCategory = 'banking' | 'email' | 'social' | 'shopping' | 'work' | 'other';

/**
 * What lists may show: the site and username, never the password or notes
 * (notes often hold recovery codes). Fetch those with `getSecret`.
 */
export interface LoginSummary extends Timestamps {
  id: EntityId;
  title: string;
  url: string | null;
  username: string | null;
  category: LoginCategory;
  hasNotes: boolean;
  passwordChangedAt: ISODateString;
  isFavorite: boolean;
  /** Whose this is. */
  profileId: EntityId;
  sortOrder: number;
}

export interface LoginSecret {
  password: string;
  notes: string | null;
}

/** Computed without the passwords ever leaving the repository. */
export interface LoginHealth {
  weak: boolean;
  /** Same password as at least one other login. */
  reused: boolean;
}

export interface NewLoginInput {
  title: string;
  url?: string | null;
  username?: string | null;
  password: string;
  category: LoginCategory;
  notes?: string | null;
  isFavorite?: boolean;
  /** Defaults to the phone owner ('me'). */
  profileId?: EntityId;
}

/** `undefined` keeps a value, `null` clears it. */
export type LoginUpdate = Partial<NewLoginInput>;
