import type { EntityId, ISODateString, Timestamps } from './common';

/** A named set of documents shared together, e.g. "KYC" or "Visa application". */
export interface DocumentBundle extends Timestamps {
  id: EntityId;
  name: string;
  /** Preset it was made from, if any (see constants/bundlePresets). */
  presetId: string | null;
  notes: string | null;
  /** Document ids in share order. */
  documentIds: EntityId[];
}

export interface NewBundleInput {
  name: string;
  presetId?: string | null;
  notes?: string | null;
  documentIds: EntityId[];
}

export type BundleUpdate = Partial<NewBundleInput>;

/** A ticked renewal checklist item for one document. */
export interface RenewalCheck {
  documentId: EntityId;
  itemId: string;
  doneAt: ISODateString;
}
