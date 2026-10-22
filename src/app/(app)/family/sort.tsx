import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PersonBadge } from '@/components/people';
import {
  Button,
  Chip,
  GlassSurface,
  IconButton,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useToast,
} from '@/design-system';
import { useAccounts } from '@/hooks/useAccounts';
import { useCards } from '@/hooks/useCards';
import { useDocuments } from '@/hooks/useDocuments';
import { useProfileMutations, useProfiles } from '@/hooks/useProfiles';
import { ME_PROFILE_ID } from '@/interfaces';
import {
  groupByName,
  type NamedItem,
  type NameGroup,
  isUsableName,
  profileForName,
} from '@/utils/people';

/** Where a name group goes: an existing person, a new person, or nowhere. */
type Target = { kind: 'profile'; id: string } | { kind: 'new' } | { kind: 'skip' };

/**
 * Gives items still on "Me" to the people named on them. Suggests a person per
 * name; nothing changes until "Sort" is tapped.
 */
export default function SortByNameScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data: profiles = [] } = useProfiles();
  const { data: cards = [] } = useCards();
  const { data: documents = [] } = useDocuments();
  const { data: accounts = [] } = useAccounts();
  const { sort } = useProfileMutations();
  const [targets, setTargets] = useState<Record<string, Target>>({});
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => {
    const items: NamedItem[] = [
      ...cards
        .filter((card) => card.profileId === ME_PROFILE_ID)
        .map((card) => ({
          entity: 'card' as const,
          id: card.id,
          title: `${card.nickname || card.issuer} ••${card.last4}`,
          holderName: card.holderName,
        })),
      ...documents
        .filter((doc) => doc.profileId === ME_PROFILE_ID)
        .map((doc) => ({
          entity: 'document' as const,
          id: doc.id,
          title: doc.title,
          holderName: doc.holderName,
        })),
      ...accounts
        .filter((account) => account.profileId === ME_PROFILE_ID)
        .map((account) => ({
          entity: 'account' as const,
          id: account.id,
          title: `${account.nickname} ••${account.last4}`,
          holderName: account.holderName,
        })),
    ];
    return groupByName(items);
  }, [cards, documents, accounts]);

  // A name that matches someone goes to them; any other name is a new person
  // until you say which one is you.
  const suggested = (group: NameGroup): Target => {
    const match = profileForName(group.name, profiles);
    if (match) return { kind: 'profile', id: match.id };
    // A bare initial is too vague to make a person from.
    return isUsableName(group.name) ? { kind: 'new' } : { kind: 'skip' };
  };
  // Groups are keyed by their first item: two people can share a printed name.
  const keyOf = (group: NameGroup) => `${group.items[0]!.entity}:${group.items[0]!.id}`;
  const targetOf = (group: NameGroup) => targets[keyOf(group)] ?? suggested(group);

  const moving = groups.filter((group) => {
    const target = targetOf(group);
    return target.kind === 'new' || (target.kind === 'profile' && target.id !== ME_PROFILE_ID);
  });
  const itemCount = moving.reduce((sum, group) => sum + group.items.length, 0);

  const apply = async () => {
    setSaving(true);
    try {
      const plan = groups.flatMap((group) => {
        const target = targetOf(group);
        if (target.kind === 'skip') return [];
        if (target.kind === 'profile' && target.id === ME_PROFILE_ID) return [];
        const items = (['card', 'document', 'account'] as const).map((entity) => ({
          entity,
          ids: group.items.filter((item) => item.entity === entity).map((item) => item.id),
        }));
        return [
          target.kind === 'new' ? { newName: group.name, items } : { profileId: target.id, items },
        ];
      });
      const moved = await sort.mutateAsync(plan);
      toast.show({ message: `${moved} items sorted`, tone: 'success' });
      router.back();
    } catch (error) {
      toast.show({
        message: error instanceof Error ? error.message : "Couldn't sort them. Try again.",
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline" style={styles.title}>
          Sort by name
        </Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Text color="inkMuted">
          These names are printed on your cards and documents. Choose who each one is — you can
          change any item later from its edit screen.
        </Text>

        {groups.map((group, index) => {
          const target = targetOf(group);
          const set = (next: Target) =>
            setTargets((current) => ({ ...current, [keyOf(group)]: next }));
          return (
            <Animated.View key={keyOf(group)} entering={riseIn(index, { stagger: 40 })}>
              <GlassSurface style={styles.group}>
                <View>
                  <Text variant="bodyStrong">{group.name}</Text>
                  <Text variant="caption" color="inkMuted" numberOfLines={2}>
                    {group.items.length} item{group.items.length === 1 ? '' : 's'} ·{' '}
                    {group.items
                      .slice(0, 3)
                      .map((item) => item.title)
                      .join(', ')}
                    {group.items.length > 3 ? '…' : ''}
                  </Text>
                </View>
                <View style={styles.chips}>
                  {profiles.map((profile) => (
                    <Chip
                      key={profile.id}
                      label={profile.relation === 'self' ? `${profile.name} (you)` : profile.name}
                      selected={target.kind === 'profile' && target.id === profile.id}
                      onPress={() => set({ kind: 'profile', id: profile.id })}
                    />
                  ))}
                  {!profileForName(group.name, profiles) && (
                    <Chip
                      label="New person"
                      selected={target.kind === 'new'}
                      onPress={() => set({ kind: 'new' })}
                    />
                  )}
                  <Chip
                    label="Leave"
                    selected={target.kind === 'skip'}
                    onPress={() => set({ kind: 'skip' })}
                  />
                </View>
                {target.kind === 'profile' && (
                  <View style={styles.result}>
                    <PersonBadge profile={profiles.find((p) => p.id === target.id)!} size={20} />
                    <Text variant="caption" color="inkMuted">
                      {target.id === ME_PROFILE_ID ? 'Stays with you' : 'Moves to this person'}
                    </Text>
                  </View>
                )}
              </GlassSurface>
            </Animated.View>
          );
        })}

        {groups.length === 0 ? (
          <Text color="inkMuted">Nothing to sort — every named item already has its person.</Text>
        ) : (
          <Button
            label={itemCount > 0 ? `Sort ${itemCount} items` : 'Nothing to move'}
            fullWidth
            loading={saving}
            disabled={itemCount === 0}
            onPress={apply}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  title: { flex: 1, textAlign: 'center' },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 14, paddingTop: 4 },
  group: { padding: 14, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
