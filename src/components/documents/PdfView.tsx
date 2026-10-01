import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Pdf from 'react-native-pdf';

import { Text } from '@/design-system';
import { useTempFileUri } from '@/hooks/useDocuments';
import type { DocumentFile } from '@/interfaces';

interface PdfViewProps {
  file: DocumentFile;
  name: string;
  width: number;
  height: number;
}

/**
 * PDFs need a real path: the hook decrypts to a temp file that's deleted on unmount
 * (and on lock / next launch if the app dies first).
 */
export function PdfView({ file, name, width, height }: PdfViewProps) {
  const { uri, failed } = useTempFileUri(file, name);

  if (failed) {
    return (
      <View style={[styles.center, { width, height }]}>
        <Text style={styles.light}>Couldn&apos;t open this PDF.</Text>
      </View>
    );
  }

  if (!uri) {
    return (
      <View style={[styles.center, { width, height }]}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }

  return (
    <Pdf
      source={{ uri, cache: false }}
      style={{ width, height, backgroundColor: 'transparent' }}
      trustAllCerts={false}
      enableDoubleTapZoom
      renderActivityIndicator={() => <ActivityIndicator color="#FFFFFF" />}
    />
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  light: { color: '#FFFFFF' },
});
