import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PdfView, ZoomableImage } from '@/components/documents';
import { FILE_ROLE_LABELS } from '@/constants/documentTypes';
import { fadeIn, Text } from '@/design-system';
import { useDocument, useDocumentFiles, useDocumentImage } from '@/hooks/useDocuments';

const BAR_HEIGHT = 56;

/** Full-screen viewer on black: pinch-zoom images, scrollable PDFs. */
export default function DocumentFileViewer() {
  const { id, fileId } = useLocalSearchParams<{ id: string; fileId: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const document = useDocument(id);
  const { data: files } = useDocumentFiles(id);
  const file = files?.find((candidate) => candidate.id === fileId);
  const isPdf = file?.mime === 'application/pdf';
  const { data: imageUri } = useDocumentImage(file && !isPdf ? file.id : undefined, 'original');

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
        {file && isPdf ? (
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
});
