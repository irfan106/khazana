import { Check, ChevronDown, Plus, Settings2, Users } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Divider, GlassSurface, PressableScale, Sheet, Text, useTheme } from '@/design-system';
import { useActiveProfile } from '@/hooks/useProfiles';
import type { Profile, ProfileRelation } from '@/interfaces';
import { initials } from '@/utils/people';

/** Sheet close animation (Sheet uses 220 ms) plus a frame. */
const SHEET_CLOSE_MS = 260;

export const RELATION_LABELS: Record<ProfileRelation, string> = {
  self: 'You',
  spouse: 'Spouse',
  parent: 'Parent',
  child: 'Child',
  sibling: 'Sibling',
  other: 'Other',
};

/** Round initials badge in the person's colour. */
export function PersonBadge({ profile, size = 28 }: { profile: Profile; size?: number }) {
  return (
    <View
      accessibilityLabel={profile.name}
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: profile.color },
      ]}
    >
      <Text
        variant="label"
        style={{ color: '#FFFFFF', fontSize: size * 0.4, lineHeight: size * 0.5 }}
        maxFontSizeMultiplier={1}
      >
        {initials(profile.name)}
      </Text>
    </View>
  );
}

/** "Priya's" / "Your", for labels like "Priya's HDFC card". */
export function possessive(profile: Profile): string {
  if (profile.relation === 'self') return 'Your';
  return profile.name.endsWith('s') ? `${profile.name}'` : `${profile.name}'s`;
}

interface PersonSwitcherProps {
  profiles: Profile[];
  active: Profile | undefined;
  onChange: (profileId: string | null) => void;
  onManage: () => void;
}

/** Chip showing who the app is showing; opens a sheet to pick someone else. */
export function PersonSwitcher({ profiles, active, onChange, onManage }: PersonSwitcherProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const pick = (profileId: string | null) => {
    setOpen(false);
    // Switch once the sheet is away: redrawing a long list can stall its close.
    if (profileId !== (active?.id ?? null)) setTimeout(() => onChange(profileId), SHEET_CLOSE_MS);
  };

  return (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Showing ${active ? active.name : 'everyone'}. Change`}
        scaleTo={0.96}
        onPress={() => setOpen(true)}
        style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.glassBorder }]}
      >
        {active ? (
          <PersonBadge profile={active} size={22} />
        ) : (
          <Users size={16} color={colors.ink} strokeWidth={1.8} />
        )}
        <Text variant="label" numberOfLines={1} style={styles.chipText}>
          {active ? active.name : 'Everyone'}
        </Text>
        <ChevronDown size={15} color={colors.inkMuted} strokeWidth={1.8} />
      </PressableScale>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Show">
        <GlassSurface style={styles.list}>
          <PersonRow label="Everyone" selected={!active} onPress={() => pick(null)}>
            <View style={[styles.everyone, { backgroundColor: colors.surfaceSunken }]}>
              <Users size={16} color={colors.ink} strokeWidth={1.8} />
            </View>
          </PersonRow>
          {profiles.map((profile) => (
            <View key={profile.id}>
              <Divider />
              <PersonRow
                label={profile.name}
                hint={RELATION_LABELS[profile.relation]}
                selected={active?.id === profile.id}
                onPress={() => pick(profile.id)}
              >
                <PersonBadge profile={profile} size={32} />
              </PersonRow>
            </View>
          ))}
          <Divider />
          <PersonRow
            label="Manage family"
            selected={false}
            onPress={() => {
              setOpen(false);
              onManage();
            }}
          >
            <View style={[styles.everyone, { backgroundColor: colors.primarySoft }]}>
              <Settings2 size={16} color={colors.primary} strokeWidth={1.8} />
            </View>
          </PersonRow>
        </GlassSurface>
      </Sheet>
    </>
  );
}

function PersonRow({
  label,
  hint,
  selected,
  onPress,
  children,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      scaleTo={0.98}
      onPress={onPress}
      style={styles.row}
    >
      {children}
      <View style={styles.rowText}>
        <Text variant="body">{label}</Text>
        {hint && (
          <Text variant="caption" color="inkMuted">
            {hint}
          </Text>
        )}
      </View>
      {selected && <Check size={18} color={colors.primary} strokeWidth={2.2} />}
    </PressableScale>
  );
}

interface OwnerPickerProps {
  profiles: Profile[];
  value: string;
  onChange: (profileId: string) => void;
  /** Opens the add-person flow. */
  onAddPerson?: () => void;
  label?: string;
}

/** "Whose is this?" — one chip per person. */
export function OwnerPicker({
  profiles,
  value,
  onChange,
  onAddPerson,
  label = 'Whose is this?',
}: OwnerPickerProps) {
  const { colors } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  const selectedOffset = offsets[value];

  // Keep the chosen person in view, e.g. after the printed name picked them.
  useEffect(() => {
    if (selectedOffset == null) return;
    scrollRef.current?.scrollTo({ x: Math.max(0, selectedOffset - 24), animated: true });
  }, [selectedOffset]);

  return (
    <View style={styles.picker}>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.pickerRow}
      >
        {profiles.map((profile) => {
          const selected = profile.id === value;
          return (
            <PressableScale
              key={profile.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={profile.name}
              scaleTo={0.95}
              onPress={() => onChange(profile.id)}
              onLayout={(event) => {
                const { x } = event.nativeEvent.layout;
                setOffsets((current) =>
                  current[profile.id] === x ? current : { ...current, [profile.id]: x },
                );
              }}
              style={[
                styles.owner,
                {
                  backgroundColor: selected ? colors.primary : colors.surface,
                  borderColor: selected ? colors.primary : colors.glassBorder,
                },
              ]}
            >
              <PersonBadge profile={profile} size={22} />
              <Text variant="label" style={{ color: selected ? colors.onPrimary : colors.ink }}>
                {profile.name}
              </Text>
            </PressableScale>
          );
        })}
        {onAddPerson && (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Add a person"
            scaleTo={0.95}
            onPress={onAddPerson}
            style={[styles.owner, { borderColor: colors.glassBorder, borderStyle: 'dashed' }]}
          >
            <Plus size={16} color={colors.primary} strokeWidth={2} />
            <Text variant="label" color="primary">
              Add person
            </Text>
          </PressableScale>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    height: 38,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth * 2,
    maxWidth: 240,
  },
  chipText: { flexShrink: 1 },
  list: { paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowText: { flex: 1, gap: 2 },
  everyone: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  picker: { gap: 8 },
  pickerRow: { gap: 8, paddingRight: 8 },
  owner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
});

/**
 * Whose an item is, as a small badge — only while everyone's things are shown
 * together (with one person picked, it would be on every item).
 */
export function OwnerBadge({ profileId, size = 20 }: { profileId: string; size?: number }) {
  const { profiles, hasFamily, activeId } = useActiveProfile();
  if (!hasFamily || activeId) return null;
  const owner = profiles.find((profile) => profile.id === profileId);
  return owner ? <PersonBadge profile={owner} size={size} /> : null;
}
