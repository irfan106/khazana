import type { DocumentType } from '@/interfaces';

/**
 * What it takes to renew a document in India, checked against Passport Seva,
 * Parivahan (Sarathi / Vahan) and RTO guidance, Oct 2026. Rules change and vary
 * by state, so every list ends by sending people to the official site.
 */
export interface ChecklistItem {
  id: string;
  label: string;
  /** Short extra detail under the label. */
  hint?: string;
  /** A document type already in the vault that covers this item. */
  needs?: DocumentType;
}

export interface RenewalChecklist {
  type: DocumentType;
  title: string;
  /** Days before expiry when renewal can start (and the checklist shows). */
  opensDaysBefore: number;
  /** One-line rule of thumb shown above the list. */
  summary: string;
  /** Official site to apply on. */
  link: { label: string; url: string };
  items: ChecklistItem[];
}

export const RENEWAL_CHECKLISTS: Partial<Record<DocumentType, RenewalChecklist>> = {
  passport: {
    type: 'passport',
    title: 'Passport re-issue',
    opensDaysBefore: 365,
    summary: 'You can apply for re-issue up to a year before expiry, or any time after.',
    link: { label: 'Passport Seva', url: 'https://www.passportindia.gov.in' },
    items: [
      {
        id: 'apply',
        label: 'Fill the re-issue form online',
        hint: 'Passport Seva website or the mPassport Seva app',
      },
      {
        id: 'old-passport',
        label: 'Old passport (original)',
        hint: 'Plus self-attested copies of the first two and last two pages',
      },
      {
        id: 'address',
        label: 'Proof of present address',
        hint: 'Aadhaar, utility bill, bank passbook or rent agreement',
        needs: 'aadhaar',
      },
      {
        id: 'dob',
        label: 'Proof of date of birth',
        hint: 'Aadhaar, PAN or birth certificate',
        needs: 'pan',
      },
      { id: 'fee', label: 'Pay the fee and book a PSK / POPSK slot' },
      { id: 'visit', label: 'Visit the Passport Seva Kendra with originals' },
    ],
  },
  driving_licence: {
    type: 'driving_licence',
    title: 'Licence renewal',
    opensDaysBefore: 365,
    summary:
      'Renew from a year before expiry. Driving on an expired licence is not allowed, even in the grace year.',
    link: { label: 'Parivahan Sarathi', url: 'https://sarathi.parivahan.gov.in' },
    items: [
      { id: 'apply', label: 'Apply for renewal on Parivahan Sarathi', hint: 'Form 9' },
      { id: 'form1', label: 'Self-declaration of fitness', hint: 'Form 1' },
      {
        id: 'medical',
        label: 'Medical certificate if you are over 40',
        hint: 'Form 1A, signed by a registered doctor',
      },
      { id: 'old-licence', label: 'Current driving licence' },
      {
        id: 'address',
        label: 'Address and age proof',
        hint: 'Aadhaar is accepted in most states',
        needs: 'aadhaar',
      },
      { id: 'photo', label: 'Recent passport-size photo and signature' },
      { id: 'fee', label: 'Pay the fee and book an RTO slot if asked' },
    ],
  },
  vehicle_rc: {
    type: 'vehicle_rc',
    title: 'Registration renewal',
    opensDaysBefore: 60,
    summary:
      'Apply no more than 60 days before expiry. The vehicle needs a fitness test at the RTO.',
    link: { label: 'Parivahan Vahan', url: 'https://vahan.parivahan.gov.in' },
    items: [
      { id: 'apply', label: 'Apply for renewal of registration', hint: 'Form 25' },
      { id: 'rc', label: 'Original registration certificate' },
      { id: 'insurance', label: 'Valid vehicle insurance', needs: 'insurance' },
      { id: 'puc', label: 'Valid PUC certificate' },
      { id: 'tax', label: 'Road tax paid (and green tax, if your state charges it)' },
      { id: 'id', label: 'ID and address proof', needs: 'aadhaar' },
      { id: 'chassis', label: 'Chassis and engine number pencil prints' },
      { id: 'fitness', label: 'Take the vehicle for the fitness test' },
    ],
  },
  insurance: {
    type: 'insurance',
    title: 'Policy renewal',
    opensDaysBefore: 45,
    summary: 'Renew before the end date so cover and no-claim bonus carry on.',
    link: { label: 'IRDAI Bima Bharosa', url: 'https://bimabharosa.irdai.gov.in' },
    items: [
      { id: 'compare', label: 'Compare the renewal quote with other insurers' },
      {
        id: 'port',
        label: 'Moving a health policy? Ask for portability early',
        hint: 'Insurers usually need the request 30–45 days before renewal',
      },
      { id: 'details', label: 'Update nominee, address and members' },
      { id: 'pay', label: 'Pay the premium before the due date' },
      { id: 'save', label: 'Save the new policy here and update the end date' },
    ],
  },
};

/** Fallback for other documents that expire. */
export const GENERIC_CHECKLIST: Omit<RenewalChecklist, 'type'> = {
  title: 'Renewal',
  opensDaysBefore: 60,
  summary: 'Start early — most renewals need the old document and a fresh proof.',
  link: { label: 'India.gov.in services', url: 'https://services.india.gov.in' },
  items: [
    { id: 'find', label: 'Find out where and how to renew' },
    { id: 'old', label: 'Keep the current document handy' },
    { id: 'id', label: 'ID and address proof', needs: 'aadhaar' },
    { id: 'photo', label: 'Recent photo, if asked' },
    { id: 'apply', label: 'Apply and pay the fee' },
  ],
};

export function renewalChecklistFor(type: DocumentType): RenewalChecklist {
  return RENEWAL_CHECKLISTS[type] ?? { ...GENERIC_CHECKLIST, type };
}
