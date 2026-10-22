import { router } from 'expo-router';
import { ChevronLeft, KeyRound, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/common';
import { healthWarning, LoginList } from '@/components/logins';
import { Chip, IconButton, riseIn, Screen, SCREEN_GUTTER, Text } from '@/design-system';
import { useLoginHealth, useLogins } from '@/hooks/useLogins';
import { useActiveProfile } from '@/hooks/useProfiles';
import type { LoginCategory } from '@/interfaces';
import { LOGIN_CATEGORY_LABELS } from '@/utils/passwords';
import { LOGIN_CATEGORIES } from '@/validation/loginSchema';

type Filter = LoginCategory | 'all' | 'attention';

export default function LoginsScreen() {
  const insets = useSafeAreaInsets();
  const { data: all = [], isLoading } = useLogins();
  const people = useActiveProfile();
  const logins = people.filter(all);
  const { data: health = {} } = useLoginHealth();
  const [filter, setFilter] = useState<Filter>('all');

  const attention = logins.filter((login) => healthWarning(login, health[login.id]));
  const categories = LOGIN_CATEGORIES.filter((category) =>
    logins.some((login) => login.category === category),
  );
  const visible =
    filter === 'all'
      ? logins
      : filter === 'attention'
        ? attention
        : logins.filter((login) => login.category === filter);

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">Passwords</Text>
          {logins.length > 0 && (
            <Text variant="caption" color={attention.length > 0 ? 'warning' : 'inkMuted'}>
              {attention.length > 0
                ? `${attention.length} to look at · ${logins.length} saved`
                : `${logins.length} saved`}
            </Text>
          )}
        </View>
        <IconButton
          icon={Search}
          accessibilityLabel="Search passwords"
          onPress={() => router.push({ pathname: '/search', params: { scope: 'logins' } })}
        />
        <IconButton
          icon={Plus}
          accessibilityLabel="Add password"
          onPress={() => router.push('/logins/new')}
        />
      </View>

      {!isLoading && logins.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={KeyRound}
            title="No passwords yet"
            body="Save sign-ins for apps and sites, or generate strong new ones. Each reveal asks for your fingerprint."
            actionLabel="Add password"
            onAction={() => router.push('/logins/new')}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        >
          {(categories.length > 1 || attention.length > 0) && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              style={styles.bleed}
            >
              <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
              {attention.length > 0 && (
                <Chip
                  label={`Needs a change · ${attention.length}`}
                  selected={filter === 'attention'}
                  onPress={() => setFilter('attention')}
                />
              )}
              {categories.length > 1 &&
                categories.map((category) => (
                  <Chip
                    key={category}
                    label={LOGIN_CATEGORY_LABELS[category]}
                    selected={filter === category}
                    onPress={() => setFilter(category)}
                  />
                ))}
            </ScrollView>
          )}
          {visible.length > 0 && (
            <Animated.View entering={riseIn(0)}>
              <LoginList
                logins={visible}
                health={health}
                onOpen={(login) =>
                  router.push({ pathname: '/logins/[id]', params: { id: login.id } })
                }
              />
            </Animated.View>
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
  headerText: { flex: 1, paddingLeft: 4 },
  content: { paddingHorizontal: SCREEN_GUTTER, paddingTop: 8, gap: 14 },
  bleed: { marginHorizontal: -SCREEN_GUTTER },
  chips: { gap: 8, paddingHorizontal: SCREEN_GUTTER },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: SCREEN_GUTTER },
});
