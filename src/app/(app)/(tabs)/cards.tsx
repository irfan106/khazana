import { router } from 'expo-router';
import { CreditCard } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, TAB_BAR_CLEARANCE } from '@/components/common';
import { riseIn, Screen, Text } from '@/design-system';

/** Phase 4 replaces this with the vertical card stack. */
export default function CardsScreen() {
  return (
    <Screen contentStyle={styles.content} edges={['top']}>
      <Animated.View entering={riseIn(0)}>
        <Text variant="title" align="center">
          Cards
        </Text>
      </Animated.View>
      <Animated.View entering={riseIn(1, { stagger: 80 })} style={styles.center}>
        <EmptyState
          icon={CreditCard}
          title="Your wallet is empty"
          body="Add a credit or debit card to see it here."
          actionLabel="Add card"
          onAction={() => router.push('/add')}
        />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, paddingBottom: TAB_BAR_CLEARANCE },
  center: { flex: 1, justifyContent: 'center' },
});
