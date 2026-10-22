import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { BundleForm } from '@/components/documents';
import { IconButton, Screen, SCREEN_GUTTER, Text, useToast } from '@/design-system';
import { useBundleMutations } from '@/hooks/useDocumentSharing';
import { useDocuments } from '@/hooks/useDocuments';

export default function NewBundleScreen() {
  const toast = useToast();
  const { create } = useBundleMutations();
  const { data: documents = [] } = useDocuments();

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">New bundle</Text>
        <View style={styles.spacer} />
      </View>
      <BundleForm
        documents={documents}
        initial={{ name: '', presetId: null, notes: '', documentIds: [] }}
        submitLabel="Save bundle"
        showPresets
        onSubmit={async (values) => {
          try {
            const bundle = await create.mutateAsync(values);
            toast.show({ message: 'Bundle saved', tone: 'success' });
            router.replace({ pathname: '/bundles/[id]', params: { id: bundle.id } });
          } catch {
            toast.show({ message: "Couldn't save the bundle. Try again.", tone: 'error' });
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  spacer: { width: 48 },
});
