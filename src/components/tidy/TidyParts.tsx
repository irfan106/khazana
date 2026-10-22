import {
  ChevronRight,
  Copy,
  CreditCard,
  ImagePlus,
  KeyRound,
  Landmark,
  type LucideIcon,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DocumentTypeIcon } from '@/components/documents';
import { Button, Divider, GlassSurface, PressableScale, Text, useTheme } from '@/design-system';
import type { TidyMember, TidySuggestion } from '@/utils/tidyUp';

const ENTITY_ICONS: Record<Exclude<TidyMember['entity'], 'document'>, LucideIcon> = {
  card: CreditCard,
  account: Landmark,
  login: KeyRound,
};

interface TidyCardProps {
  suggestion: TidySuggestion;
  onOpen: (member: TidyMember) => void;
  onDelete: (member: TidyMember) => Promise<unknown>;
  onAddScan: (member: TidyMember) => void;
  onIgnore: () => void;
}

/** One suggestion: what's wrong, the items involved and what to do about it. */
export function TidyCard({ suggestion, onOpen, onDelete, onAddScan, onIgnore }: TidyCardProps) {
  const { colors, haptics } = useTheme();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const duplicate = suggestion.kind === 'duplicate';

  const remove = async (member: TidyMember) => {
    if (confirming !== member.id) {
      haptics.notify('warning');
      setConfirming(member.id);
      return;
    }
    setDeleting(member.id);
    try {
      await onDelete(member);
    } finally {
      setDeleting(null);
      setConfirming(null);
    }
  };

  const deleteButton = (member: TidyMember) => (
    <Button
      label={confirming === member.id ? 'Tap to delete' : 'Delete'}
      icon={Trash2}
      variant={confirming === member.id ? 'danger' : 'ghost'}
      size="sm"
      loading={deleting === member.id}
      onPress={() => void remove(member)}
    />
  );

  // One item: the row itself is the suggestion, with its actions underneath.
  if (suggestion.members.length === 1) {
    const member = suggestion.members[0]!;
    return (
      <GlassSurface style={styles.compact}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Open ${member.title}. ${suggestion.title}`}
          scaleTo={0.98}
          onPress={() => onOpen(member)}
          style={styles.memberMain}
        >
          <MemberIcon member={member} />
          <View style={styles.flex}>
            <Text variant="bodyStrong" numberOfLines={2}>
              {suggestion.title}
            </Text>
            <Text variant="caption" color="inkMuted" numberOfLines={2}>
              {suggestion.body}
            </Text>
          </View>
          <ChevronRight size={16} color={colors.inkSubtle} strokeWidth={1.7} />
        </PressableScale>
        <View style={styles.actions}>
          {suggestion.kind === 'no-scan' ? (
            <Button
              label="Add a scan"
              icon={ImagePlus}
              size="sm"
              variant="glass"
              onPress={() => onAddScan(member)}
            />
          ) : (
            deleteButton(member)
          )}
          <Button label="Ignore" variant="ghost" size="sm" onPress={onIgnore} />
        </View>
      </GlassSurface>
    );
  }

  return (
    <GlassSurface style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.badge, { backgroundColor: colors.warningSoft }]}>
          {duplicate ? (
            <Copy size={16} color={colors.warning} strokeWidth={1.8} />
          ) : suggestion.kind === 'no-scan' ? (
            <ImagePlus size={16} color={colors.warning} strokeWidth={1.8} />
          ) : (
            <Sparkles size={16} color={colors.warning} strokeWidth={1.8} />
          )}
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{suggestion.title}</Text>
          <Text variant="caption" color="inkMuted">
            {suggestion.body}
          </Text>
        </View>
      </View>

      <View style={[styles.members, { backgroundColor: colors.surfaceSunken }]}>
        {suggestion.members.map((member, index) => {
          return (
            <View key={member.id}>
              {index > 0 && <Divider />}
              <View style={styles.member}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${member.title}`}
                  scaleTo={0.98}
                  onPress={() => onOpen(member)}
                  style={styles.memberMain}
                >
                  <MemberIcon member={member} />
                  <View style={styles.flex}>
                    <Text numberOfLines={1}>{member.title}</Text>
                    <Text variant="caption" color="inkMuted" numberOfLines={1}>
                      {member.detail}
                    </Text>
                  </View>
                  <ChevronRight size={16} color={colors.inkSubtle} strokeWidth={1.7} />
                </PressableScale>
                {deleteButton(member)}
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.actions}>
        <Button label="Keep all" variant="glass" size="sm" onPress={onIgnore} />
      </View>
    </GlassSurface>
  );
}

function MemberIcon({ member }: { member: TidyMember }) {
  const { colors } = useTheme();
  if (member.entity === 'document') {
    return <DocumentTypeIcon type={member.documentType ?? 'custom'} size={36} />;
  }
  const Icon = ENTITY_ICONS[member.entity];
  return (
    <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
      <Icon size={17} color={colors.primary} strokeWidth={1.7} />
    </View>
  );
}

/** Home's nudge into Tidy up. */
export function TidyBanner({ count, onPress }: { count: number; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Tidy up, ${count} suggestion${count === 1 ? '' : 's'}`}
      scaleTo={0.98}
      onPress={onPress}
    >
      <GlassSurface style={styles.banner}>
        <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
          <Sparkles size={16} color={colors.primary} strokeWidth={1.8} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">Tidy up</Text>
          <Text variant="caption" color="inkMuted">
            {count} suggestion{count === 1 ? '' : 's'} — duplicates, old cards, missing scans
          </Text>
        </View>
        <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
      </GlassSurface>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 12 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: 2 },
  members: { borderRadius: 14, paddingHorizontal: 12 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  memberMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  compact: { padding: 14, gap: 6 },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
});
