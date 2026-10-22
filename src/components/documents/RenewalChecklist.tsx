import { Check, ChevronRight, ExternalLink } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { renewalChecklistFor } from '@/constants/renewalChecklists';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import { GlassSurface, PressableScale, ProgressBar, Text, useTheme } from '@/design-system';
import type { DocumentRecord, ISODate } from '@/interfaces';
import { daysUntil } from '@/utils/dates';

/** Is it time to start renewing? (Inside the window before expiry, or already expired.) */
export function renewalIsOpen(document: DocumentRecord, now = new Date()): boolean {
  if (!document.expiresOn) return false;
  const { opensDaysBefore } = renewalChecklistFor(document.type);
  return daysUntil(document.expiresOn as ISODate, now) <= opensDaysBefore;
}

interface RenewalChecklistProps {
  document: DocumentRecord;
  done: Set<string>;
  onToggle: (itemId: string, done: boolean) => void;
  /** Other documents in the vault, to point at the ones an item needs. */
  documents: DocumentRecord[];
  onOpenDocument: (document: DocumentRecord) => void;
  onAddDocument: (type: DocumentRecord['type']) => void;
}

/** What to gather to renew this document, ticked off as you go. */
export function RenewalChecklist({
  document,
  done,
  onToggle,
  documents,
  onOpenDocument,
  onAddDocument,
}: RenewalChecklistProps) {
  const { colors } = useTheme();
  const checklist = renewalChecklistFor(document.type);
  const count = checklist.items.filter((item) => done.has(item.id)).length;

  return (
    <GlassSurface style={styles.panel}>
      <View style={styles.head}>
        <Text variant="headline" style={styles.flex}>
          {checklist.title}
        </Text>
        <Text variant="label" color="inkMuted">
          {count} of {checklist.items.length}
        </Text>
      </View>
      <ProgressBar
        value={count / checklist.items.length}
        height={8}
        striped={false}
        tone="success"
        accessibilityLabel={`${count} of ${checklist.items.length} done`}
      />
      <Text variant="caption" color="inkMuted">
        {checklist.summary}
      </Text>

      {checklist.items.map((item) => {
        const checked = done.has(item.id);
        const linked = item.needs
          ? documents.find((other) => other.type === item.needs && other.id !== document.id)
          : undefined;
        return (
          <View key={item.id} style={styles.item}>
            <PressableScale
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={item.label}
              scaleTo={0.98}
              onPress={() => onToggle(item.id, !checked)}
              style={styles.itemMain}
            >
              <View
                style={[
                  styles.box,
                  checked
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { borderColor: colors.inkSubtle },
                ]}
              >
                {checked && <Check size={14} color={colors.onPrimary} strokeWidth={3} />}
              </View>
              <View style={styles.flex}>
                <Text
                  variant="body"
                  color={checked ? 'inkMuted' : 'ink'}
                  style={checked && styles.struck}
                >
                  {item.label}
                </Text>
                {item.hint && (
                  <Text variant="caption" color="inkMuted">
                    {item.hint}
                  </Text>
                )}
              </View>
            </PressableScale>
            {item.needs && (
              <Pressable
                accessibilityRole="button"
                onPress={() => (linked ? onOpenDocument(linked) : onAddDocument(item.needs!))}
                style={styles.linked}
                hitSlop={6}
              >
                <Text variant="caption" color={linked ? 'primary' : 'inkMuted'}>
                  {linked
                    ? `Your ${DOCUMENT_TYPES[item.needs].shortLabel} is saved here`
                    : `Add your ${DOCUMENT_TYPES[item.needs].shortLabel}`}
                </Text>
                <ChevronRight size={14} color={linked ? colors.primary : colors.inkMuted} />
              </Pressable>
            )}
          </View>
        );
      })}

      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL(checklist.link.url)}
        style={styles.official}
        hitSlop={8}
      >
        <ExternalLink size={15} color={colors.primary} strokeWidth={1.8} />
        <Text variant="label" color="primary">
          Apply on {checklist.link.label}
        </Text>
      </Pressable>
      <Text variant="caption" color="inkSubtle">
        Rules differ by state and change over time — check the official site before you go.
      </Text>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, gap: 2 },
  item: { gap: 4 },
  itemMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  struck: { textDecorationLine: 'line-through' },
  linked: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 34 },
  official: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
});
