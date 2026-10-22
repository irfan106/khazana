import type { EntityId, ISODate, ISODateString, Timestamps } from './common';

export type DocumentType =
  | 'aadhaar'
  | 'pan'
  | 'passport'
  | 'driving_licence'
  | 'voter_id'
  | 'vehicle_rc'
  | 'insurance'
  | 'custom';

/** Type-specific extra fields (validated per type by the document registry). */
export type DocumentFields = Record<string, string>;

export interface DocumentRecord extends Timestamps {
  id: EntityId;
  type: DocumentType;
  title: string;
  number: string | null;
  holderName: string | null;
  issuedOn: ISODate | null;
  expiresOn: ISODate | null;
  issuer: string | null;
  fields: DocumentFields;
  isFavorite: boolean;
  /** Whose this is. */
  profileId: EntityId;
  sortOrder: number;
  notes: string | null;
}

export interface NewDocumentInput {
  type: DocumentType;
  title: string;
  number?: string | null;
  holderName?: string | null;
  issuedOn?: ISODate | null;
  expiresOn?: ISODate | null;
  issuer?: string | null;
  fields?: DocumentFields;
  isFavorite?: boolean;
  /** Defaults to the phone owner ('me'). */
  profileId?: EntityId;
  notes?: string | null;
}

export type DocumentUpdate = Partial<NewDocumentInput>;

export type DocumentFileRole = 'front' | 'back' | 'page' | 'pdf';

/** Metadata for an encrypted file blob. The blob itself lives in the encrypted file store. */
export interface DocumentFile {
  id: EntityId;
  documentId: EntityId;
  role: DocumentFileRole;
  mime: string;
  size: number;
  position: number;
  hasThumbnail: boolean;
  createdAt: ISODateString;
}

export interface NewDocumentFileInput {
  /** Must equal the id returned by the encrypted file store. */
  id: EntityId;
  documentId: EntityId;
  role: DocumentFileRole;
  mime: string;
  size: number;
  hasThumbnail?: boolean;
}
