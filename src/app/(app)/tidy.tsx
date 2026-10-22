import { router } from 'expo-router';
import { ChevronLeft, Sparkles } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/common';
import { TidyCard } from '@/components/tidy';
import { Button, IconButton, riseIn, Screen, SCREEN_GUTTER, Text, useToast } from '@/design-system';
import { useActiveProfile } from '@/hooks/useProfiles';
import { useTidyActions, useTidySuggestions } from '@/hooks/useTidyUp';
import type { TidyKind, TidyMember } from '@/utils/tidyUp';

const SECTIONS: { title: string; kinds: TidyKind[] }[] = [
  { title: 'Saved twice', kinds: ['duplicate'] },
  { title: 'Old and replaced', kinds: ['old-card', 'old-document'] },
  { title: 'Missing scans', kinds: ['no-scan'] },
];

/** Suggestions to keep the vault clean: duplicates, long-expired items, missing scans. */
export default function TidyUpScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { activeId, active } = useActiveProfile();
  const { suggestions, ignoredCount } = useTidySuggestions(activeId);
  const { ignore, reset, remove } = useTidyActions();

  const open = (member: TidyMember) => {
    switch (member.entity) {
      case 'card':
        return router.navigate({ pathname: '/cards', params: { focus: member.id } });
      case 'document':
        return router.push({ pathname: '/documents/[id]', params: { id: member.id } });
      case 'account':
        return router.push({ pathname: '/accounts/[id]', params: { id: member.id } });
      case 'login':
        return router.push({ pathname: '/logins/[id]', params: { id: member.id } });
    }
  };

  const deleteMember = async (member: TidyMember) => {
    try {
      await remove(member);
      toast.show({ message: `${member.title} deleted`, tone: 'success' });
    } catch {
      toast.show({ message: "Couldn't delete it. Try again.", tone: 'error' });
    }
  };

  let index = 0;
  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">{active ? `Tidy up · ${active.name}` : 'Tidy up'}</Text>
          {suggestions.length > 0 && (
            <Text variant="caption" color="inkMuted">
              {suggestions.length} suggestion{suggestions.length === 1 ? '' : 's'}
            </Text>
          )}
        </View>
        <View style={styles.spacer} />
      </View>

      {suggestions.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={Sparkles}
            title="All tidy"
            body="No duplicates, old cards or missing scans. Suggestions show up here when there are."
          />
          {ignoredCount > 0 && (
            <Button
              label={`Show ${ignoredCount} ignored`}
              variant="ghost"
              onPress={() => reset.mutate()}
            />
          )}
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        >
          <Text color="inkMuted">
            Nothing is deleted unless you tap Delete twice. Ignore a suggestion to hide it.
          </Text>
          {SECTIONS.map((section) => {
            const items = suggestions.filter((item) => section.kinds.includes(item.kind));
            if (items.length === 0) return null;
            return (
              <View key={section.title} style={styles.section}>
                <Text variant="overline" color="inkMuted" uppercase>
                  {section.title} · {items.length}
                </Text>
                {items.map((suggestion) => (
                  <Animated.View key={suggestion.key} entering={riseIn(index++, { stagger: 40 })}>
                    <TidyCard
                      suggestion={suggestion}
                      onOpen={open}
                      onDelete={deleteMember}
                      onAddScan={(member) =>
                        router.push({ pathname: '/documents/[id]/edit', params: { id: member.id } })
                      }
                      onIgnore={() => ignore.mutate(suggestion.key)}
                    />
                  </Animated.View>
                ))}
              </View>
            );
          })}
          {ignoredCount > 0 && (
            <Button
              label={`Show ${ignoredCount} ignored`}
              variant="ghost"
              onPress={() => reset.mutate()}
            />
          )}
        </ScrollView>
      )}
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
  headerText: { flex: 1, alignItems: 'center' },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 18, paddingTop: 8 },
  section: { gap: 10 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: SCREEN_GUTTER, gap: 12 },
});
