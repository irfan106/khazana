import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { FormSkeleton } from '@/components/common';
import { DocumentForm } from '@/components/documents';
import { IconButton, Screen, SCREEN_GUTTER, Text, useToast } from '@/design-system';
import {
  isFileTooLarge,
  useDocument,
  useDocumentFiles,
  useDocumentMutations,
} from '@/hooks/useDocuments';
import { useDocumentScreenGate } from '@/hooks/useDocumentScreenGate';
import { documentToForm, toNewDocumentInput } from '@/validation/documentSchema';

export default function EditDocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const document = useDocument(id);
  const { data: files } = useDocumentFiles(id);
  const { update } = useDocumentMutations();
  // Editing shows the full number and the scans: same check as revealing them.
  const { allowed } = useDocumentScreenGate(id, document, 'Edit');

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Edit document</Text>
        <View style={styles.spacer} />
      </View>
      {document && files && allowed ? (
        <DocumentForm
          initialValues={documentToForm(document)}
          editing
          existingFiles={files}
          submitLabel="Save changes"
          onSubmit={async ({ values, attachments, removedFileIds }) => {
            try {
              await update.mutateAsync({
                id: document.id,
                patch: toNewDocumentInput(values),
                attachments,
                removedFileIds,
              });
              toast.show({ message: 'Document updated', tone: 'success' });
              router.back();
              return true;
            } catch (error) {
              toast.show({
                message: isFileTooLarge(error)
                  ? 'That file is over 25 MB. Try a smaller one.'
                  : "Couldn't save every change. Check the document and try again.",
                tone: 'error',
              });
              return false;
            }
          }}
        />
      ) : (
        <FormSkeleton />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  spacer: { width: 48 },
});
