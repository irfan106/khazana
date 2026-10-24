import { Eye, FileText, Maximize2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FILE_ROLE_LABELS } from '@/constants/documentTypes';
import { PressableScale, Text, useTheme } from '@/design-system';
import type { DocumentFile } from '@/interfaces';

import { HIDDEN_SCAN_BLUR, SecureImage } from './SecureImage';

interface DocumentGalleryProps {
  files: DocumentFile[];
  width: number;
  onOpen: (file: DocumentFile) => void;
  onIndexChange?: (index: number) => void;
  /** Scans that show the full number stay blurred until revealed; a tap asks to reveal. */
  hidden?: boolean;
  onReveal?: () => void;
}

const RATIO = 1.45;

/** Swipeable pages of a document's attachments; tap opens the full-screen viewer. */
export function DocumentGallery({
  files,
  width,
  onOpen,
  onIndexChange,
  hidden = false,
  onReveal,
}: DocumentGalleryProps) {
  const { colors, radius } = useTheme();
  const [index, setIndex] = useState(0);
  const height = Math.round(width / RATIO);

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width, borderRadius: radius.lg }}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          setIndex(next);
          onIndexChange?.(next);
        }}
      >
        {files.map((file) => {
          const isPdf = file.mime === 'application/pdf';
          return (
            <PressableScale
              key={file.id}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${hidden ? 'Show' : 'Open'} ${FILE_ROLE_LABELS[file.role]}`}
              scaleTo={0.98}
              onPress={() => (hidden ? onReveal?.() : onOpen(file))}
              style={[
                styles.page,
                { width, height, backgroundColor: colors.surfaceSunken, borderRadius: radius.lg },
              ]}
            >
              {hidden ? (
                <>
                  {!isPdf && file.hasThumbnail && (
                    <SecureImage
                      fileId={file.id}
                      variant="thumb"
                      contentFit="cover"
                      blurRadius={HIDDEN_SCAN_BLUR}
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      styles.cover,
                      { backgroundColor: colors.backdrop },
                    ]}
                  >
                    <View style={styles.coverIcon}>
                      <Eye size={22} color="#FFFFFF" strokeWidth={1.8} />
                    </View>
                    <Text variant="label" style={styles.badgeText}>
                      Tap to show
                    </Text>
                  </View>
                </>
              ) : isPdf ? (
                <View style={styles.pdf}>
                  <FileText size={48} color={colors.inkMuted} strokeWidth={1.2} />
                  <Text variant="label" color="inkMuted">
                    Open PDF
                  </Text>
                </View>
              ) : (
                <SecureImage
                  fileId={file.id}
                  variant="original"
                  contentFit="contain"
                  style={StyleSheet.absoluteFill}
                  placeholder={
                    file.hasThumbnail ? (
                      <SecureImage
                        fileId={file.id}
                        variant="thumb"
                        contentFit="contain"
                        style={StyleSheet.absoluteFill}
                      />
                    ) : undefined
                  }
                />
              )}
              <View style={[styles.badge, { backgroundColor: colors.backdrop }]}>
                <Text variant="caption" style={styles.badgeText}>
                  {FILE_ROLE_LABELS[file.role]}
                </Text>
                {!hidden && <Maximize2 size={12} color="#FFFFFF" strokeWidth={2} />}
              </View>
            </PressableScale>
          );
        })}
      </ScrollView>

      {files.length > 1 && (
        <View style={styles.dots}>
          {files.map((file, dot) => (
            <View
              key={file.id}
              style={[
                styles.dot,
                { backgroundColor: dot === index ? colors.primary : colors.inkSubtle },
                dot === index && styles.dotActive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, alignItems: 'center' },
  page: { overflow: 'hidden' },
  pdf: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  badge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
  },
  badgeText: { color: '#FFFFFF' },
  cover: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  coverIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, opacity: 0.6 },
  dotActive: { width: 16, opacity: 1 },
});
