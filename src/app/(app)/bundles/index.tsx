import { router } from 'expo-router';
import { ChevronLeft, FolderOpen, Plus } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/common';
import { BundleList } from '@/components/documents';
import { IconButton, riseIn, Screen, SCREEN_GUTTER, Text } from '@/design-system';
import { useBundles } from '@/hooks/useDocumentSharing';
import { useDocuments } from '@/hooks/useDocuments';

export default function BundlesScreen() {
  const insets = useSafeAreaInsets();
  const { data: bundles = [], isLoading } = useBundles();
  const { data: documents = [] } = useDocuments();

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline">Bundles</Text>
          {bundles.length > 0 && (
            <Text variant="caption" color="inkMuted">
              {bundles.length} saved
            </Text>
          )}
        </View>
        <IconButton
          icon={Plus}
          accessibilityLabel="New bundle"
          onPress={() => router.push('/bundles/new')}
        />
      </View>

      {!isLoading && bundles.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={FolderOpen}
            title="No bundles yet"
            body="Group documents you're asked for together — KYC, a visa file, vehicle papers — and share them as one PDF."
            actionLabel="New bundle"
            onAction={() => router.push('/bundles/new')}
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        >
          <Animated.View entering={riseIn(0)}>
            <BundleList
              bundles={bundles}
              documents={documents}
              onOpen={(bundle) =>
                router.push({ pathname: '/bundles/[id]', params: { id: bundle.id } })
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
