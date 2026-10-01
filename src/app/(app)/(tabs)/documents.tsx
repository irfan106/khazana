import { router } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, TAB_BAR_CLEARANCE } from '@/components/common';
import { riseIn, Screen, Text } from '@/design-system';

/** Phase 5 replaces this with the documents grid. */
export default function DocumentsScreen() {
  return (
    <Screen contentStyle={styles.content} edges={['top']}>
      <Animated.View entering={riseIn(0)}>
        <Text variant="title" align="center">
          Documents
        </Text>
      </Animated.View>
      <Animated.View entering={riseIn(1, { stagger: 80 })} style={styles.center}>
        <EmptyState
          icon={FileText}
          title="No documents yet"
          body="Keep Aadhaar, PAN, passport and more — encrypted, always with you."
          actionLabel="Add document"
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
