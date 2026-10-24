import { Image } from 'expo-image';
import { FileText, Images, ScanLine, X } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { FILE_ROLE_LABELS } from '@/constants/documentTypes';
import { Button, fadeIn, fadeOut, Text, useTheme } from '@/design-system';
import type { CaptureSource } from '@/hooks/useDocuments';
import type { DocumentFile, DocumentFileRole } from '@/interfaces';

import { HIDDEN_SCAN_BLUR, SecureImage } from './SecureImage';

export type AttachmentItem =
  | { kind: 'stored'; key: string; file: DocumentFile }
  | { kind: 'pending'; key: string; source: CaptureSource; role: DocumentFileRole };

interface AttachmentTrayProps {
  items: AttachmentItem[];
  busy?: boolean;
  onScan: () => void;
  onPhotos: () => void;
  onPdf: () => void;
  onRemove: (item: AttachmentItem) => void;
  onCycleRole: (item: AttachmentItem) => void;
  /**
   * Blur saved scans of types that show the full number (Aadhaar, PAN, passport).
   * New captures stay sharp: the user has just taken them.
   */
  hideStoredScans?: boolean;
}

const THUMB_WIDTH = 92;
const THUMB_HEIGHT = 120;

/** Attachments on the add/edit form: thumbnails with role labels, plus capture buttons. */
export function AttachmentTray({
  items,
  busy,
  onScan,
  onPhotos,
  onPdf,
  onRemove,
  onCycleRole,
  hideStoredScans = false,
}: AttachmentTrayProps) {
  const { colors, radius } = useTheme();

  return (
    <View style={styles.wrap}>
      {items.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbs}
        >
          {items.map((item) => {
            const role = item.kind === 'stored' ? item.file.role : item.role;
            const isPdf =
              item.kind === 'stored'
                ? item.file.mime === 'application/pdf'
                : item.source.kind === 'pdf';
            return (
              <Animated.View
                key={item.key}
                entering={fadeIn()}
                exiting={fadeOut()}
                layout={LinearTransition.duration(200)}
                style={styles.thumbColumn}
              >
                <View
                  style={[
                    styles.thumb,
                    { backgroundColor: colors.surfaceSunken, borderRadius: radius.md },
                  ]}
                >
                  {isPdf ? (
                    <View style={styles.pdf}>
                      <FileText size={30} color={colors.inkMuted} strokeWidth={1.4} />
                      <Text variant="caption" color="inkMuted">
                        PDF
                      </Text>
                    </View>
                  ) : item.kind === 'stored' ? (
                    <SecureImage
                      fileId={item.file.id}
                      blurRadius={hideStoredScans ? HIDDEN_SCAN_BLUR : undefined}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : (
                    <Image
                      source={{ uri: item.source.uri }}
                      cachePolicy="none"
                      contentFit="cover"
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove attachment"
                    hitSlop={8}
                    onPress={() => onRemove(item)}
                    style={[styles.remove, { backgroundColor: colors.backdrop }]}
                  >
                    <X size={14} color="#FFFFFF" strokeWidth={2.2} />
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Side: ${FILE_ROLE_LABELS[role]}. Tap to change`}
                  disabled={isPdf}
                  hitSlop={6}
                  onPress={() => onCycleRole(item)}
                >
                  <Text variant="caption" color={isPdf ? 'inkMuted' : 'primary'} align="center">
                    {FILE_ROLE_LABELS[role]}
                  </Text>
                </Pressable>
              </Animated.View>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.actions}>
        <Button
          label="Scan"
          icon={ScanLine}
          variant="glass"
          size="sm"
          onPress={onScan}
          disabled={busy}
          style={styles.action}
        />
        <Button
          label="Photos"
          icon={Images}
          variant="glass"
          size="sm"
          onPress={onPhotos}
          disabled={busy}
          style={styles.action}
        />
        <Button
          label="PDF"
          icon={FileText}
          variant="glass"
          size="sm"
          onPress={onPdf}
          disabled={busy}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  thumbs: { gap: 10, paddingVertical: 2 },
  thumbColumn: { gap: 6, width: THUMB_WIDTH },
  thumb: { width: THUMB_WIDTH, height: THUMB_HEIGHT, overflow: 'hidden' },
  pdf: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  remove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
});
