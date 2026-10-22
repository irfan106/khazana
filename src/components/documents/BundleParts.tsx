import { Check, ChevronRight, FolderOpen } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { bundlePresetById } from '@/constants/bundlePresets';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import { Divider, GlassSurface, PressableScale, Text, useTheme } from '@/design-system';
import type { DocumentBundle, DocumentRecord, DocumentType } from '@/interfaces';

import { DocumentTypeIcon } from './DocumentTypeIcon';

/** Preset types a bundle doesn't hold yet (e.g. a KYC bundle with no PAN). */
export function missingTypes(bundle: DocumentBundle, documents: DocumentRecord[]): DocumentType[] {
  const preset = bundlePresetById(bundle.presetId);
  if (!preset) return [];
  const held = new Set(
    documents.filter((doc) => bundle.documentIds.includes(doc.id)).map((doc) => doc.type),
  );
  return preset.types.filter((type) => !held.has(type));
}

export function bundleSubtitle(bundle: DocumentBundle, documents: DocumentRecord[]): string {
  const count = documents.filter((doc) => bundle.documentIds.includes(doc.id)).length;
  const missing = missingTypes(bundle, documents);
  const held = `${count} document${count === 1 ? '' : 's'}`;
  return missing.length > 0
    ? `${held} · needs ${missing.map((type) => DOCUMENT_TYPES[type].shortLabel).join(', ')}`
    : held;
}

/** Frosted list of bundles with how many documents each holds. */
export function BundleList({
  bundles,
  documents,
  onOpen,
}: {
  bundles: DocumentBundle[];
  documents: DocumentRecord[];
  onOpen: (bundle: DocumentBundle) => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.panel}>
      {bundles.map((bundle, index) => (
        <View key={bundle.id}>
          {index > 0 && <Divider />}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${bundle.name}, ${bundleSubtitle(bundle, documents)}`}
            scaleTo={0.98}
            onPress={() => onOpen(bundle)}
            style={styles.row}
          >
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <FolderOpen size={20} color={colors.primary} strokeWidth={1.7} />
            </View>
            <View style={styles.text}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {bundle.name}
              </Text>
              <Text
                variant="caption"
                color={missingTypes(bundle, documents).length > 0 ? 'warning' : 'inkMuted'}
                numberOfLines={1}
              >
                {bundleSubtitle(bundle, documents)}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
          </PressableScale>
        </View>
      ))}
    </GlassSurface>
  );
}

/** Documents as rows with a tick, for choosing what goes in a bundle. */
export function DocumentPickList({
  documents,
  selected,
  onToggle,
}: {
  documents: DocumentRecord[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.panel}>
      {documents.map((document, index) => {
        const position = selected.indexOf(document.id);
        const checked = position >= 0;
        return (
          <View key={document.id}>
            {index > 0 && <Divider />}
            <PressableScale
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={document.title}
              scaleTo={0.98}
              onPress={() => onToggle(document.id)}
              style={styles.row}
            >
              <DocumentTypeIcon type={document.type} size={36} />
              <View style={styles.text}>
                <Text variant="body" numberOfLines={1}>
                  {document.title}
                </Text>
                <Text variant="caption" color="inkMuted" numberOfLines={1}>
                  {DOCUMENT_TYPES[document.type].label}
                  {document.holderName ? ` · ${document.holderName}` : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.tick,
                  checked
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { borderColor: colors.inkSubtle },
                ]}
              >
                {checked && <Check size={14} color={colors.onPrimary} strokeWidth={3} />}
              </View>
            </PressableScale>
          </View>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  tick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
