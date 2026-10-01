import { Image, type ImageContentFit } from 'expo-image';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/design-system';
import { useDocumentImage } from '@/hooks/useDocuments';

interface SecureImageProps {
  fileId: string;
  variant?: 'original' | 'thumb';
  contentFit?: ImageContentFit;
  style?: StyleProp<ViewStyle>;
  /** Shown while decrypting; defaults to a sunken fill. */
  placeholder?: React.ReactNode;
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
