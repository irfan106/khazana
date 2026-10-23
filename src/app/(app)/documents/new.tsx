import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FormSkeleton } from '@/components/common';

import { DocumentForm, DocumentTypePicker } from '@/components/documents';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import { IconButton, Screen, SCREEN_GUTTER, Text, useToast, Deferred } from '@/design-system';
import { isFileTooLarge, useDocumentMutations } from '@/hooks/useDocuments';
import { useActiveProfile } from '@/hooks/useProfiles';
import type { DocumentType } from '@/interfaces';
import { emptyDocumentForm, toNewDocumentInput } from '@/validation/documentSchema';

const isDocumentType = (value: unknown): value is DocumentType =>
  typeof value === 'string' && value in DOCUMENT_TYPES;

export default function NewDocumentScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { defaultOwnerId } = useActiveProfile();
  const { create } = useDocumentMutations();
  const presetType = isDocumentType(params.type) ? params.type : null;
  const [type, setType] = useState<DocumentType | null>(presetType);

  const back = () => (type && !presetType ? setType(null) : router.back());

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton
          icon={type && !presetType ? ChevronLeft : X}
          accessibilityLabel={type && !presetType ? 'Choose another type' : 'Cancel'}
          onPress={back}
        />
        <Text variant="headline">{type ? 'Add document' : 'What are you adding?'}</Text>
        <View style={styles.spacer} />
      </View>

      {type ? (
        <Deferred fallback={<FormSkeleton hero rows={4} />}>
          <DocumentForm
            key={type}
            initialValues={emptyDocumentForm(type, defaultOwnerId)}
            submitLabel="Save document"
            onSubmit={async ({ values, attachments }) => {
              try {
                await create.mutateAsync({ input: toNewDocumentInput(values), attachments });
                toast.show({ message: 'Document saved', tone: 'success' });
                router.back();
                return true;
              } catch (error) {
                toast.show({
                  message: isFileTooLarge(error)
                    ? 'That file is over 25 MB. Try a smaller one.'
                    : "Couldn't save this document. Try again.",
                  tone: 'error',
                });
                return false;
              }
            }}
          />
        </Deferred>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.picker, { paddingBottom: insets.bottom + 24 }]}
        >
          <DocumentTypePicker onPick={setType} />
        </ScrollView>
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
  picker: { paddingHorizontal: SCREEN_GUTTER, paddingTop: 8 },
});
