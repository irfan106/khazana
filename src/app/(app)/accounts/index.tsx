import { router } from 'expo-router';
import { ChevronLeft, Landmark, Plus } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountList } from '@/components/accounts';
import { EmptyState } from '@/components/common';
import { IconButton, riseIn, Screen, SCREEN_GUTTER, Text } from '@/design-system';
import { useAccounts } from '@/hooks/useAccounts';
import { useActiveProfile } from '@/hooks/useProfiles';

export default function AccountsScreen() {
  const insets = useSafeAreaInsets();
  const { data: all = [], isLoading } = useAccounts();
  const people = useActiveProfile();
  const accounts = people.filter(all);

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">Bank accounts</Text>
          {accounts.length > 0 && (
            <Text variant="caption" color="inkMuted">
              {accounts.length} saved
            </Text>
          )}
        </View>
        <IconButton
          icon={Plus}
          accessibilityLabel="Add bank account"
          onPress={() => router.push('/accounts/new')}
        />
      </View>

      {!isLoading && accounts.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={Landmark}
            title="No bank accounts yet"
            body="Keep account numbers, IFSC, UPI IDs and — if you choose — your MPIN and UPI PIN, encrypted."
            actionLabel="Add bank account"
            onAction={() => router.push('/accounts/new')}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        >
          <Animated.View entering={riseIn(0)}>
            <AccountList
              accounts={accounts}
              onOpen={(account) =>
                router.push({ pathname: '/accounts/[id]', params: { id: account.id } })
              }
            />
          </Animated.View>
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
  content: { paddingHorizontal: SCREEN_GUTTER, paddingTop: 8 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: SCREEN_GUTTER },
});
