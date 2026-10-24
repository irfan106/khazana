import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PdfView, ZoomableImage } from '@/components/documents';
import { DOCUMENT_TYPES, FILE_ROLE_LABELS } from '@/constants/documentTypes';
import { fadeIn, Text } from '@/design-system';
import { useConfirmIdentity } from '@/hooks/useConfirmIdentity';
import { useDocument, useDocumentFiles, useDocumentImage } from '@/hooks/useDocuments';
import { isScanRevealed } from '@/stores/scanRevealStore';

const BAR_HEIGHT = 56;

/**
 * Full-screen viewer on black: pinch-zoom images, scrollable PDFs. Scans that show the
 * full number open only straight after a reveal on the detail screen; otherwise they
 * stay covered (and undecrypted) until the same check passes here.
 */
export default function DocumentFileViewer() {
  const { id, fileId } = useLocalSearchParams<{ id: string; fileId: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const document = useDocument(id);
  const confirmIdentity = useConfirmIdentity();
  // Decided once on open, so the scan doesn't vanish mid-zoom when the reveal expires.
  const [shown, setShown] = useState(() => !!id && isScanRevealed(id));
  const { data: files } = useDocumentFiles(id);
  const file = files?.find((candidate) => candidate.id === fileId);
  const isPdf = file?.mime === 'application/pdf';
  // Fail closed: nothing is decrypted or shown until we know whether the type hides scans.
  const covered = !!document && !!DOCUMENT_TYPES[document.type].hideScans && !shown;
  const viewable = !!document && !covered;
  const { data: imageUri } = useDocumentImage(
    viewable && file && !isPdf ? file.id : undefined,
    'original',
  );

  const reveal = async () => {
    if (!document) return;
    if (await confirmIdentity(`Show your ${DOCUMENT_TYPES[document.type].label} scans`)) {
      setShown(true);
    }
  };

  const viewHeight = height - insets.top - insets.bottom - BAR_HEIGHT;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={[styles.bar, { marginTop: insets.top }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={12}
          onPress={() => router.back()}
          style={styles.close}
        >
          <X size={22} color="#FFFFFF" strokeWidth={2} />
        </Pressable>
        <View style={styles.titles}>
          <Text variant="label" style={styles.light} numberOfLines={1}>
            {document?.title ?? ''}
          </Text>
          {file && (
            <Text variant="caption" style={styles.muted}>
              {FILE_ROLE_LABELS[file.role]}
            </Text>
          )}
        </View>
        <View style={styles.close} />
      </View>

      <Animated.View entering={fadeIn()} style={styles.stage}>
        {covered ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show this scan"
            onPress={() => void reveal()}
            style={styles.cover}
          >
            <View style={styles.coverIcon}>
              <Eye size={24} color="#FFFFFF" strokeWidth={1.8} />
            </View>
            <Text variant="label" style={styles.light}>
              Tap to show
            </Text>
          </Pressable>
        ) : viewable && file && isPdf ? (
          <PdfView
            file={file}
            name={document?.title ?? 'Document'}
            width={width}
            height={viewHeight}
          />
        ) : imageUri ? (
          <ZoomableImage uri={imageUri} width={width} height={viewHeight} />
        ) : (
          <ActivityIndicator color="#FFFFFF" />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#05080F' },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, alignItems: 'center' },
  light: { color: '#FFFFFF' },
  muted: { color: 'rgba(255,255,255,0.6)' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cover: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  coverIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
