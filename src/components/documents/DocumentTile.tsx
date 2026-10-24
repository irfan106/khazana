import { LinearGradient } from 'expo-linear-gradient';
import { FileText } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { OwnerBadge } from '@/components/people';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import { PressableScale, Text, useTheme } from '@/design-system';
import type { DocumentFile, DocumentRecord } from '@/interfaces';
import { maskIdNumber } from '@/utils/documentNumbers';

import { DOCUMENT_ICONS, DocumentTypeIcon } from './DocumentTypeIcon';
import { ExpiryBadge } from './ExpiryBadge';
import { HIDDEN_SCAN_BLUR, SecureImage } from './SecureImage';

interface DocumentTileProps {
  document: DocumentRecord;
  cover?: DocumentFile;
  width: number;
  onPress: () => void;
}

const PREVIEW_RATIO = 0.68;

/**
 * Grid tile: decrypted thumbnail (or accent art), type, title, masked number, expiry.
 * Thumbnails of types whose scans show the full number are blurred.
 */
export function DocumentTile({ document, cover, width, onPress }: DocumentTileProps) {
  const { colors, radius, shadows } = useTheme();
  const spec = DOCUMENT_TYPES[document.type];
  const previewHeight = Math.round(width * PREVIEW_RATIO);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${document.title}, ${spec.label}`}
      onPress={onPress}
      scaleTo={0.97}
      style={[
        styles.tile,
        {
          width,
          backgroundColor: colors.surfaceStrong,
          borderRadius: radius.lg,
          borderColor: colors.glassBorder,
        },
        shadows.soft,
      ]}
    >
      <View
        style={[
          styles.preview,
          {
            height: previewHeight,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
          },
        ]}
      >
        {cover?.hasThumbnail ? (
          <SecureImage
            fileId={cover.id}
            variant="thumb"
            // Aadhaar / PAN / passport scans show the full number; keep them unreadable here.
            blurRadius={spec.hideScans ? HIDDEN_SCAN_BLUR : undefined}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <AccentArt
            accent={spec.accent}
            pdf={cover?.mime === 'application/pdf'}
            type={document.type}
          />
        )}
        <View style={styles.typeChip}>
          <View style={[styles.typeChipFill, { backgroundColor: colors.surfaceStrong }]} />
          <DocumentTypeIcon type={document.type} size={26} />
          <Text variant="caption" style={styles.typeLabel} numberOfLines={1}>
            {spec.shortLabel}
          </Text>
        </View>
        <View style={styles.owner}>
          <OwnerBadge profileId={document.profileId} size={24} />
        </View>
      </View>

      <View style={styles.body}>
        <Text variant="label" numberOfLines={1}>
          {document.title}
        </Text>
        <Text variant="caption" color="inkMuted" tabular numberOfLines={1}>
          {document.number ? maskIdNumber(document.number) : document.holderName || ' '}
        </Text>
        {document.expiresOn ? <ExpiryBadge expiresOn={document.expiresOn} compact /> : null}
      </View>
    </PressableScale>
  );
}

function AccentArt({
  accent,
  pdf,
  type,
}: {
  accent: string;
  pdf: boolean;
  type: DocumentRecord['type'];
}) {
  const Icon = pdf ? FileText : DOCUMENT_ICONS[type];
  return (
    <LinearGradient
      colors={[`${accent}33`, `${accent}0D`]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[StyleSheet.absoluteFill, styles.art]}
    >
      <Icon size={44} color={accent} strokeWidth={1.2} opacity={0.55} />
      {pdf && (
        <Text variant="caption" style={{ color: accent }}>
          PDF
        </Text>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  owner: { position: 'absolute', top: 8, right: 8 },
  tile: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  preview: { overflow: 'hidden' },
  art: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  typeChip: {
    position: 'absolute',
    left: 8,
    top: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 10,
    paddingLeft: 2,
    height: 30,
    borderRadius: 15,
    overflow: 'hidden',
    maxWidth: '85%',
  },
  typeChipFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.9 },
  typeLabel: { flexShrink: 1 },
  body: { padding: 12, gap: 4 },
});
