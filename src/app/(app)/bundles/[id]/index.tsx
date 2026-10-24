import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, FileStack, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DocumentTypeIcon, missingTypes, ShareLabel } from '@/components/documents';
import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import {
  Button,
  Divider,
  GlassSurface,
  IconButton,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Switch,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import {
  useBundle,
  useBundleMutations,
  useFilesOf,
  useShareCopy,
  useSuggestMasks,
} from '@/hooks/useDocumentSharing';
import { useDocuments } from '@/hooks/useDocuments';
import type { ShareSource } from '@/hooks/useDocumentSharing';

export default function BundleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const bundle = useBundle(id);
  const { data: allDocuments = [] } = useDocuments();
  const { remove } = useBundleMutations();
  const suggestMasks = useSuggestMasks();
  const shareCopy = useShareCopy();

  const documents = (bundle?.documentIds ?? []).flatMap((docId) => {
    const doc = allDocuments.find((item) => item.id === docId);
    return doc ? [doc] : [];
  });
  const { data: filesOf = {} } = useFilesOf(documents.map((doc) => doc.id));
  const hasSensitive = documents.some((doc) => DOCUMENT_TYPES[doc.type].number.sensitive);

  const [hideNumbers, setHideNumbers] = useState(true);
  const [label, setLabel] = useState('');
  const [sharing, setSharing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!bundle) return <Screen>{null}</Screen>;

  const missing = missingTypes(bundle, allDocuments);
  const pageCount = documents.reduce((sum, doc) => sum + (filesOf[doc.id]?.length ?? 0), 0);

  const share = async () => {
    setSharing(true);
    try {
      const sources: ShareSource[] = [];
      const notFound: string[] = [];
      for (const doc of documents) {
        const files = filesOf[doc.id] ?? [];
        const hide = hideNumbers && !!DOCUMENT_TYPES[doc.type].number.sensitive;
        const pages = [];
        let hidden = 0;
        for (const file of files.filter((item) => item.mime === 'image/jpeg')) {
          const masks = hide
            ? await suggestMasks(file, {
                number: doc.number,
                digitGroups: doc.type === 'aadhaar',
              }).catch(() => [])
            : [];
          hidden += masks.length;
          pages.push({ file, masks });
        }
        if (hide && pages.length > 0 && hidden === 0) notFound.push(doc.title);
        sources.push({ pages, pdfs: files.filter((item) => item.mime === 'application/pdf') });
      }
      if (notFound.length > 0) {
        // Don't send a copy that was meant to be masked but isn't.
        toast.show({
          message: `Couldn't find the number on ${notFound.join(', ')}. Open it and use Share a copy to hide it by hand.`,
          tone: 'error',
        });
        return;
      }
      const result = await shareCopy(sources, {
        title: bundle.name,
        label,
        asImage: false,
      });
      // Null: the identity check was cancelled; nothing was shared.
      if (result && result.skipped > 0) {
        toast.show({ message: 'A password-protected PDF was left out.', tone: 'info' });
      }
    } catch {
      toast.show({ message: "Couldn't prepare the PDF. Try again.", tone: 'error' });
    } finally {
      setSharing(false);
    }
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      haptics.notify('warning');
      setConfirmDelete(true);
      return;
    }
    remove.mutate(bundle.id, {
      onSuccess: () => {
        toast.show({ message: 'Bundle deleted', tone: 'success' });
        router.back();
      },
    });
  };

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <View style={styles.headerText}>
          <Text variant="headline" numberOfLines={1}>
            {bundle.name}
          </Text>
          <Text variant="caption" color="inkMuted">
            {documents.length} document{documents.length === 1 ? '' : 's'} · {pageCount} page
            {pageCount === 1 ? '' : 's'}
          </Text>
        </View>
        <IconButton
          icon={Pencil}
          accessibilityLabel="Edit bundle"
          onPress={() => router.push({ pathname: '/bundles/[id]/edit', params: { id: bundle.id } })}
        />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        {missing.length > 0 && (
          <Animated.View entering={riseIn(0)}>
            <GlassSurface style={styles.missing}>
              <Text variant="bodyStrong">Still needed</Text>
              {missing.map((type) => (
                <PressableScale
                  key={type}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${DOCUMENT_TYPES[type].label}`}
                  scaleTo={0.98}
                  onPress={() => router.push({ pathname: '/documents/new', params: { type } })}
                  style={styles.row}
                >
                  <DocumentTypeIcon type={type} size={32} />
                  <Text style={styles.flex}>{DOCUMENT_TYPES[type].label}</Text>
                  <Plus size={18} color={colors.primary} strokeWidth={2} />
                </PressableScale>
              ))}
              <Text variant="caption" color="inkMuted">
                After adding it, edit the bundle to tick it in.
              </Text>
            </GlassSurface>
          </Animated.View>
        )}

        <Animated.View entering={riseIn(1)}>
          {documents.length > 0 ? (
            <GlassSurface style={styles.list}>
              {documents.map((doc, index) => (
                <View key={doc.id}>
                  {index > 0 && <Divider />}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={doc.title}
                    scaleTo={0.98}
                    onPress={() =>
                      router.push({ pathname: '/documents/[id]', params: { id: doc.id } })
                    }
                    style={styles.row}
                  >
                    <Text variant="label" color="inkSubtle" style={styles.position}>
                      {index + 1}
                    </Text>
                    <DocumentTypeIcon type={doc.type} size={36} />
                    <View style={styles.flex}>
                      <Text numberOfLines={1}>{doc.title}</Text>
                      <Text variant="caption" color="inkMuted">
                        {filesOf[doc.id]?.length
                          ? `${filesOf[doc.id]!.length} page${filesOf[doc.id]!.length === 1 ? '' : 's'}`
                          : 'No scan yet — leaves a gap in the PDF'}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
                  </PressableScale>
                </View>
              ))}
            </GlassSurface>
          ) : (
            <Text color="inkMuted">No documents in this bundle yet. Tap edit to add some.</Text>
          )}
        </Animated.View>

        {bundle.notes ? (
          <Text variant="caption" color="inkMuted">
            {bundle.notes}
          </Text>
        ) : null}

        {pageCount > 0 && (
          <Animated.View entering={riseIn(2)} style={styles.shareBlock}>
            <Text variant="overline" color="inkMuted" uppercase>
              Share as one PDF
            </Text>
            {hasSensitive && (
              <GlassSurface style={styles.option}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">Hide Aadhaar number</Text>
                  <Text variant="caption" color="inkMuted">
                    Only the last 4 digits show, like a masked Aadhaar.
                  </Text>
                </View>
                <Switch
                  value={hideNumbers}
                  onValueChange={setHideNumbers}
                  accessibilityLabel="Hide Aadhaar number"
                />
              </GlassSurface>
            )}
            <ShareLabel value={label} onChange={setLabel} />
            <Button
              label={sharing ? 'Preparing PDF…' : 'Share PDF'}
              icon={FileStack}
              fullWidth
              loading={sharing}
              onPress={share}
            />
            <Text variant="caption" color="inkMuted">
              Card fronts and backs share a page, like a photocopy. The PDF isn&apos;t encrypted and
              is deleted from this phone once shared.
            </Text>
          </Animated.View>
        )}

        <Button
          label={confirmDelete ? 'Tap again to delete' : 'Delete bundle'}
          icon={Trash2}
          variant={confirmDelete ? 'danger' : 'glass'}
          fullWidth
          loading={remove.isPending}
          onPress={handleDelete}
        />
        <Text variant="caption" color="inkSubtle" align="center">
          Deleting a bundle keeps its documents.
        </Text>
      </ScrollView>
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
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 16, paddingTop: 8 },
  missing: { padding: 14, gap: 8 },
  list: { paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  position: { width: 16, textAlign: 'center' },
  flex: { flex: 1, gap: 2 },
  shareBlock: { gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
});
