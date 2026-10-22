import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { BundleForm } from '@/components/documents';
import { IconButton, Screen, SCREEN_GUTTER, Text, useToast } from '@/design-system';
import { useBundle, useBundleMutations } from '@/hooks/useDocumentSharing';
import { useDocuments } from '@/hooks/useDocuments';

export default function EditBundleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const bundle = useBundle(id);
  const { update } = useBundleMutations();
  const { data: documents = [] } = useDocuments();

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Edit bundle</Text>
        <View style={styles.spacer} />
      </View>
      {bundle && (
        <BundleForm
          documents={documents}
          initial={bundle}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            try {
              await update.mutateAsync({ id: bundle.id, patch: values });
              toast.show({ message: 'Bundle updated', tone: 'success' });
              router.back();
            } catch {
              toast.show({ message: "Couldn't save changes. Try again.", tone: 'error' });
            }
          }}
        />
      )}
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
