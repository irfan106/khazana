import { Image, type ImageContentFit } from 'expo-image';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/design-system';
import { useDocumentImage } from '@/hooks/useDocuments';

/** Blur for scans that show the full number (DocumentTypeSpec.hideScans) until revealed. */
export const HIDDEN_SCAN_BLUR = 40;

interface SecureImageProps {
  fileId: string;
  variant?: 'original' | 'thumb';
  contentFit?: ImageContentFit;
  style?: StyleProp<ViewStyle>;
  /** Shown while decrypting; defaults to a sunken fill. */
  placeholder?: React.ReactNode;
  /** Blurs the image (hidden scans show only as a soft preview). */
  blurRadius?: number;
}

/**
 * Decrypts an attachment into memory and renders it. `cachePolicy="none"` keeps
 * expo-image from writing the plaintext to its disk cache.
 */
export function SecureImage({
  fileId,
  variant = 'thumb',
  contentFit = 'cover',
  style,
  placeholder,
  blurRadius,
}: SecureImageProps) {
  const { colors } = useTheme();
  const { data } = useDocumentImage(fileId, variant);

  return (
    <View style={[styles.frame, style]}>
      {data ? (
        <Image
          source={{ uri: data }}
          cachePolicy="none"
          contentFit={contentFit}
          blurRadius={blurRadius}
          transition={180}
          style={StyleSheet.absoluteFill}
          accessibilityIgnoresInvertColors
        />
      ) : (
        (placeholder ?? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surfaceSunken }]} />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
});
