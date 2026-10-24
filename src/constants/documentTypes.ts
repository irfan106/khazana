import type { DocumentFileRole, DocumentType } from '@/interfaces';
import {
  formatAadhaar,
  isValidAadhaar,
  isValidDrivingLicence,
  isValidPan,
  isValidPassport,
  isValidVehicleRegistration,
  isValidVoterId,
} from '@/utils/documentNumbers';

export type FieldKeyboard = 'default' | 'number-pad' | 'date';

/** A type-specific extra field, stored in `documents.fields`. */
export interface ExtraFieldSpec {
  key: string;
  label: string;
  placeholder?: string;
  keyboard?: FieldKeyboard;
  autoCapitalize?: 'none' | 'words' | 'characters';
}

export interface NumberSpec {
  label: string;
  placeholder: string;
  required: boolean;
  keyboard?: 'default' | 'number-pad';
  /** Live formatting while typing. */
  format?: (input: string) => string;
  validate?: (value: string) => boolean;
  invalidMessage?: string;
  /** Secret-ish numbers (Aadhaar) show masked until revealed. */
  sensitive?: boolean;
}

export interface DocumentTypeSpec {
  type: DocumentType;
  label: string;
  /** Short chip label. */
  shortLabel: string;
  /** One-line hint on the type picker. */
  hint: string;
  /** Tile accent (works on both themes). */
  accent: string;
  number: NumberSpec;
  holderLabel: string | null;
  issuerLabel: string | null;
  issuerRequired: boolean;
  hasIssuedOn: boolean;
  expiry: 'required' | 'optional' | 'none';
  expiryLabel: string;
  /** Suggested attachment slots; any document can also hold extra pages. */
  sides: DocumentFileRole[];
  fields: ExtraFieldSpec[];
  /**
   * Its scans show the full number (Aadhaar, PAN, passport), so they stay blurred on the
   * detail screen until revealed, behind the same check as the number.
   */
  hideScans?: boolean;
}

export const DOCUMENT_TYPES: Record<DocumentType, DocumentTypeSpec> = {
  aadhaar: {
    type: 'aadhaar',
    hideScans: true,
    label: 'Aadhaar',
    shortLabel: 'Aadhaar',
    hint: '12-digit UIDAI number',
    accent: '#C2693E',
    number: {
      label: 'Aadhaar number',
      placeholder: '1234 5678 9012',
      required: true,
      keyboard: 'number-pad',
      format: formatAadhaar,
      validate: isValidAadhaar,
      invalidMessage: "This Aadhaar number doesn't look right. Check the digits.",
      sensitive: true,
    },
    holderLabel: 'Name',
    issuerLabel: null,
    issuerRequired: false,
    hasIssuedOn: false,
    expiry: 'none',
    expiryLabel: 'Valid till',
    sides: ['front', 'back'],
    fields: [
      { key: 'dob', label: 'Date of birth', placeholder: 'DD/MM/YYYY', keyboard: 'date' },
      { key: 'vid', label: 'Virtual ID (VID)', placeholder: '16 digits', keyboard: 'number-pad' },
    ],
  },
  pan: {
    type: 'pan',
    hideScans: true,
    label: 'PAN card',
    shortLabel: 'PAN',
    hint: 'Permanent Account Number',
    accent: '#3E6BC2',
    number: {
      label: 'PAN',
      placeholder: 'ABCDE1234F',
      required: true,
      format: (input) =>
        input
          .replace(/[^a-z0-9]/gi, '')
          .toUpperCase()
          .slice(0, 10),
      validate: isValidPan,
      invalidMessage: 'PAN looks like ABCDE1234F.',
    },
    holderLabel: 'Name',
    issuerLabel: null,
    issuerRequired: false,
    hasIssuedOn: false,
    expiry: 'none',
    expiryLabel: 'Valid till',
    sides: ['front'],
    fields: [
      { key: 'fatherName', label: "Father's name", autoCapitalize: 'words' },
      { key: 'dob', label: 'Date of birth', placeholder: 'DD/MM/YYYY', keyboard: 'date' },
    ],
  },
  passport: {
    type: 'passport',
    hideScans: true,
    label: 'Passport',
    shortLabel: 'Passport',
    hint: 'Travel document',
    accent: '#5B7FC4',
    number: {
      label: 'Passport number',
      placeholder: 'A1234567',
      required: true,
      format: (input) =>
        input
          .replace(/[^a-z0-9]/gi, '')
          .toUpperCase()
          .slice(0, 8),
      validate: isValidPassport,
      invalidMessage: 'Passport numbers look like A1234567.',
    },
    holderLabel: 'Name',
    issuerLabel: 'Place of issue',
    issuerRequired: false,
    hasIssuedOn: true,
    expiry: 'required',
    expiryLabel: 'Expires on',
    sides: ['front', 'back'],
    fields: [
      { key: 'nationality', label: 'Nationality', placeholder: 'Indian', autoCapitalize: 'words' },
      { key: 'dob', label: 'Date of birth', placeholder: 'DD/MM/YYYY', keyboard: 'date' },
      { key: 'fileNumber', label: 'File number', autoCapitalize: 'characters' },
    ],
  },
  driving_licence: {
    type: 'driving_licence',
    label: 'Driving licence',
    shortLabel: 'Licence',
    hint: 'DL issued by your RTO',
    accent: '#3E8E6B',
    number: {
      label: 'Licence number',
      placeholder: 'MH14 20110012345',
      required: true,
      format: (input) =>
        input
          .replace(/[^a-z0-9 -]/gi, '')
          .toUpperCase()
          .slice(0, 20),
      validate: isValidDrivingLicence,
      invalidMessage: 'Licence numbers start with a state code, like MH14…',
    },
    holderLabel: 'Name',
    issuerLabel: 'Issuing RTO',
    issuerRequired: false,
    hasIssuedOn: true,
    expiry: 'required',
    expiryLabel: 'Valid till',
    sides: ['front', 'back'],
    fields: [
      { key: 'vehicleClasses', label: 'Vehicle classes', placeholder: 'LMV, MCWG' },
      { key: 'dob', label: 'Date of birth', placeholder: 'DD/MM/YYYY', keyboard: 'date' },
    ],
  },
  voter_id: {
    type: 'voter_id',
    label: 'Voter ID',
    shortLabel: 'Voter ID',
    hint: 'EPIC card',
    accent: '#8A5BB8',
    number: {
      label: 'EPIC number',
      placeholder: 'ABC1234567',
      required: true,
      format: (input) =>
        input
          .replace(/[^a-z0-9]/gi, '')
          .toUpperCase()
          .slice(0, 10),
      validate: isValidVoterId,
      invalidMessage: 'EPIC numbers look like ABC1234567.',
    },
    holderLabel: 'Name',
    issuerLabel: null,
    issuerRequired: false,
    hasIssuedOn: false,
    expiry: 'none',
    expiryLabel: 'Valid till',
    sides: ['front', 'back'],
    fields: [{ key: 'constituency', label: 'Constituency', autoCapitalize: 'words' }],
  },
  vehicle_rc: {
    type: 'vehicle_rc',
    label: 'Vehicle RC',
    shortLabel: 'RC',
    hint: 'Registration certificate',
    accent: '#B8862F',
    number: {
      label: 'Registration number',
      placeholder: 'MH12 AB 1234',
      required: true,
      format: (input) =>
        input
          .replace(/[^a-z0-9 ]/gi, '')
          .toUpperCase()
          .slice(0, 14),
      validate: isValidVehicleRegistration,
      invalidMessage: 'Registration numbers look like MH12AB1234.',
    },
    holderLabel: 'Owner',
    issuerLabel: 'Registering authority',
    issuerRequired: false,
    hasIssuedOn: true,
    expiry: 'optional',
    expiryLabel: 'Valid till',
    sides: ['front', 'back'],
    fields: [
      { key: 'model', label: 'Make & model', placeholder: 'Maruti Swift', autoCapitalize: 'words' },
      { key: 'chassis', label: 'Chassis number', autoCapitalize: 'characters' },
    ],
  },
  insurance: {
    type: 'insurance',
    label: 'Insurance',
    shortLabel: 'Insurance',
    hint: 'Health, life, motor policies',
    accent: '#2F8F9A',
    number: {
      label: 'Policy number',
      placeholder: 'Policy no.',
      required: true,
      format: (input) => input.toUpperCase().slice(0, 40),
    },
    holderLabel: 'Policy holder',
    issuerLabel: 'Insurer',
    issuerRequired: true,
    hasIssuedOn: true,
    expiry: 'optional',
    expiryLabel: 'Renews on',
    sides: ['page'],
    fields: [
      { key: 'policyType', label: 'Policy type', placeholder: 'Health, Motor, Term…' },
      { key: 'sumInsured', label: 'Sum insured', placeholder: '₹5,00,000', keyboard: 'number-pad' },
      { key: 'premium', label: 'Premium', placeholder: '₹12,000 / year' },
    ],
  },
  custom: {
    type: 'custom',
    label: 'Other document',
    shortLabel: 'Other',
    hint: 'Anything else worth keeping',
    accent: '#5F6B7A',
    number: {
      label: 'Reference number',
      placeholder: 'Optional',
      required: false,
      format: (input) => input.slice(0, 40),
    },
    holderLabel: 'Name',
    issuerLabel: 'Issued by',
    issuerRequired: false,
    hasIssuedOn: true,
    expiry: 'optional',
    expiryLabel: 'Expires on',
    sides: ['page'],
    fields: [],
  },
};

export const DOCUMENT_TYPE_ORDER: DocumentType[] = [
  'aadhaar',
  'pan',
  'passport',
  'driving_licence',
  'voter_id',
  'vehicle_rc',
  'insurance',
  'custom',
];

export function documentTypeSpec(type: DocumentType): DocumentTypeSpec {
  return DOCUMENT_TYPES[type];
}

export const FILE_ROLE_LABELS: Record<DocumentFileRole, string> = {
  front: 'Front',
  back: 'Back',
  page: 'Page',
  pdf: 'PDF',
};
