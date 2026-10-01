import {
  BookUser,
  CarFront,
  FileText,
  Fingerprint,
  IdCard,
  type LucideIcon,
  ShieldCheck,
  SquareUserRound,
  Vote,
} from 'lucide-react-native';
import { View } from 'react-native';

import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import type { DocumentType } from '@/interfaces';

export const DOCUMENT_ICONS: Record<DocumentType, LucideIcon> = {
  aadhaar: Fingerprint,
  pan: IdCard,
  passport: BookUser,
  driving_licence: SquareUserRound,
  voter_id: Vote,
  vehicle_rc: CarFront,
  insurance: ShieldCheck,
  custom: FileText,
};

/** Type icon on a soft disc tinted with the type's accent. */
export function DocumentTypeIcon({ type, size = 40 }: { type: DocumentType; size?: number }) {
  const Icon = DOCUMENT_ICONS[type];
  const accent = DOCUMENT_TYPES[type].accent;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `${accent}1F`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={size * 0.5} color={accent} strokeWidth={1.7} />
    </View>
  );
}
