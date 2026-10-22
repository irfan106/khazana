import type { DocumentType } from '@/interfaces';

/** Ready-made sets of documents people are often asked for together. */
export interface BundlePreset {
  id: string;
  name: string;
  hint: string;
  types: DocumentType[];
}

export const BUNDLE_PRESETS: BundlePreset[] = [
  {
    id: 'kyc',
    name: 'KYC',
    hint: 'Bank, broker or SIM verification',
    types: ['aadhaar', 'pan'],
  },
  {
    id: 'visa',
    name: 'Visa application',
    hint: 'Passport plus ID for the embassy file',
    types: ['passport', 'pan', 'aadhaar'],
  },
  {
    id: 'travel',
    name: 'Travel',
    hint: 'What to carry on a trip abroad',
    types: ['passport', 'driving_licence', 'insurance'],
  },
  {
    id: 'vehicle',
    name: 'Vehicle papers',
    hint: 'For a traffic check or selling the vehicle',
    types: ['driving_licence', 'vehicle_rc', 'insurance'],
  },
  {
    id: 'rental',
    name: 'Rental agreement',
    hint: 'Landlord or police verification',
    types: ['aadhaar', 'pan'],
  },
];

export function bundlePresetById(id: string | null | undefined): BundlePreset | undefined {
  return BUNDLE_PRESETS.find((preset) => preset.id === id);
}

interface PresetCandidate {
  id: string;
  type: DocumentType;
  holderName: string | null;
}

const personKey = (name: string | null) => (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * One document per type the preset needs, in its order, preferring a single
 * person's documents (the holder who has most of the set) so a KYC bundle
 * doesn't pair one person's Aadhaar with someone else's PAN.
 */
export function pickPresetDocuments(preset: BundlePreset, documents: PresetCandidate[]): string[] {
  const relevant = documents.filter((doc) => preset.types.includes(doc.type));
  const coverage = new Map<string, Set<DocumentType>>();
  for (const doc of relevant) {
    const key = personKey(doc.holderName);
    if (!key) continue;
    coverage.set(key, (coverage.get(key) ?? new Set()).add(doc.type));
  }
  let person: string | null = null;
  for (const [key, types] of coverage) {
    if (person == null || types.size > coverage.get(person)!.size) person = key;
  }
  return preset.types.flatMap((type) => {
    const match =
      relevant.find((doc) => doc.type === type && personKey(doc.holderName) === person) ??
      relevant.find((doc) => doc.type === type);
    return match ? [match.id] : [];
  });
}
