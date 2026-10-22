import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Plus, Wand2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PersonBadge, PersonSheet, RELATION_LABELS } from '@/components/people';
import {
  Divider,
  GlassSurface,
  IconButton,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useAccounts } from '@/hooks/useAccounts';
import { useCards } from '@/hooks/useCards';
import { useDocuments } from '@/hooks/useDocuments';
import { useLogins } from '@/hooks/useLogins';
import { useProfileMutations, useProfiles } from '@/hooks/useProfiles';
import { ME_PROFILE_ID, type Profile } from '@/interfaces';
import { groupByName, isUsableName } from '@/utils/people';

/** The people whose things are kept here, and a way to sort existing items to them. */
export default function FamilyScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const { data: profiles = [] } = useProfiles();
  const { data: cards = [] } = useCards();
  const { data: documents = [] } = useDocuments();
  const { data: accounts = [] } = useAccounts();
  const { data: logins = [] } = useLogins();
  const { create, update, remove } = useProfileMutations();
  const [editing, setEditing] = useState<Profile | 'new' | null>(null);

  const counts = useMemo(() => {
    const byOwner = new Map<string, number>();
    for (const item of [...cards, ...documents, ...accounts, ...logins]) {
      byOwner.set(item.profileId, (byOwner.get(item.profileId) ?? 0) + 1);
    }
    return byOwner;
  }, [cards, documents, accounts, logins]);

  // Items still on "Me" that name several different people are worth sorting.
  const sortable = useMemo(() => {
    const mine = [
      ...cards.filter((card) => card.profileId === ME_PROFILE_ID),
      ...documents.filter((doc) => doc.profileId === ME_PROFILE_ID),
      ...accounts.filter((account) => account.profileId === ME_PROFILE_ID),
    ];
    return groupByName(
      mine.map((item) => ({
        entity: 'card',
        id: item.id,
        title: '',
        holderName: item.holderName,
      })),
      // Bare initials ("J") can't become a person, so they don't count.
    ).filter((group) => isUsableName(group.name)).length;
  }, [cards, documents, accounts]);

  const person = editing && editing !== 'new' ? editing : undefined;

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline" style={styles.title}>
          Family
        </Text>
        <IconButton
          icon={Plus}
          accessibilityLabel="Add a person"
          onPress={() => setEditing('new')}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Text color="inkMuted">
          Keep your family&apos;s cards and documents here too. Pick a person at the top of Home to
          see just theirs.
        </Text>

        <Animated.View entering={riseIn(0)}>
          <GlassSurface style={styles.list}>
            {profiles.map((profile, index) => {
              const count = counts.get(profile.id) ?? 0;
              return (
                <View key={profile.id}>
                  {index > 0 && <Divider />}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`${profile.name}, ${count} items. Edit`}
                    scaleTo={0.98}
                    onPress={() => setEditing(profile)}
                    style={styles.row}
                  >
                    <PersonBadge profile={profile} size={40} />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{profile.name}</Text>
                      <Text variant="caption" color="inkMuted">
                        {RELATION_LABELS[profile.relation]} · {count} item{count === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
                  </PressableScale>
                </View>
              );
            })}
          </GlassSurface>
        </Animated.View>

        {sortable > 1 && (
          <Animated.View entering={riseIn(1)}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Sort by name"
              scaleTo={0.98}
              onPress={() => router.push('/family/sort')}
            >
              <GlassSurface style={styles.sort}>
                <View style={[styles.sortIcon, { backgroundColor: colors.primarySoft }]}>
                  <Wand2 size={18} color={colors.primary} strokeWidth={1.8} />
                </View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">Sort by name</Text>
                  <Text variant="caption" color="inkMuted">
                    {sortable} different names are on your items. Give each person theirs in one go.
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
              </GlassSurface>
            </PressableScale>
          </Animated.View>
        )}
      </ScrollView>

      <PersonSheet
        visible={editing != null}
        onClose={() => setEditing(null)}
        person={person}
        onSave={async (input) => {
          if (person) await update.mutateAsync({ id: person.id, patch: input });
          else await create.mutateAsync(input);
          toast.show({ message: person ? 'Saved' : `${input.name.trim()} added`, tone: 'success' });
          setEditing(null);
        }}
        onRemove={
          person
            ? async () => {
                await remove.mutateAsync(person.id);
                toast.show({ message: `${person.name} removed`, tone: 'success' });
                setEditing(null);
              }
            : undefined
        }
      />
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
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 16, paddingTop: 4 },
  list: { paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  flex: { flex: 1, gap: 2 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  sortIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
