import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { Skeleton, useTheme } from '@/design-system';
import { useDocumentImage } from '@/hooks/useDocuments';
import { type MaskRect, rectFromPoints } from '@/utils/masking';

interface MaskEditorProps {
  fileId: string;
  width: number;
  masks: MaskRect[];
  onChange: (masks: MaskRect[]) => void;
  /** While drawing, a drag adds a box; otherwise the page only shows the boxes. */
  drawing: boolean;
}

/** Smallest box kept from a drag, as a fraction of the page. */
const MIN_SIZE = 0.015;

/**
 * A page with black boxes over what won't be shared. Drag to add a box, tap a
 * box to remove it. The boxes are painted into the copy, not laid on top.
 */
export function MaskEditor({ fileId, width, masks, onChange, drawing }: MaskEditorProps) {
  const { colors, radius } = useTheme();
  const { data } = useDocumentImage(fileId, 'original');
  const [aspect, setAspect] = useState(1.45);
  const [draft, setDraft] = useState<MaskRect | null>(null);
  const height = width / aspect;

  const toPoint = (x: number, y: number) => ({ x: x / width, y: y / height });
  const boxFor = (event: { x: number; y: number; translationX: number; translationY: number }) =>
    rectFromPoints(
      toPoint(event.x - event.translationX, event.y - event.translationY),
      toPoint(event.x, event.y),
    );
  const pan = Gesture.Pan()
    .enabled(drawing)
    .runOnJS(true)
    .minDistance(4)
    .onStart((event) => setDraft(boxFor(event)))
    .onUpdate((event) => setDraft(boxFor(event)))
    .onEnd((event) => {
      const box = boxFor(event);
      if (box.width > MIN_SIZE && box.height > MIN_SIZE) onChange([...masks, box]);
      setDraft(null);
    })
    .onFinalize(() => setDraft(null));

  return (
    <GestureDetector gesture={pan}>
      <View
        style={[
          styles.page,
          {
            width,
            height,
            borderRadius: radius.md,
            borderColor: drawing ? colors.primary : colors.hairline,
          },
        ]}
      >
        {data ? (
          <Image
            source={{ uri: data }}
            cachePolicy="none"
            contentFit="fill"
            style={StyleSheet.absoluteFill}
            onLoad={(event) => {
              const { width: w, height: h } = event.source;
              if (w > 0 && h > 0) setAspect(w / h);
            }}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Skeleton height={height} radius="md" />
        )}
        {masks.map((mask, index) => (
          <Pressable
            key={`${index}-${mask.x}-${mask.y}`}
            accessibilityRole="button"
            accessibilityLabel="Hidden area. Tap to show it again."
            disabled={!drawing}
            onPress={() => onChange(masks.filter((_, i) => i !== index))}
            style={[styles.mask, place(mask, width, height)]}
          />
        ))}
        {draft && (
          <View
            pointerEvents="none"
            style={[
              styles.mask,
              styles.draft,
              { borderColor: colors.primary },
              place(draft, width, height),
            ]}
          />
        )}
      </View>
    </GestureDetector>
  );
}

const place = (mask: MaskRect, width: number, height: number) => ({
  left: mask.x * width,
  top: mask.y * height,
  width: mask.width * width,
  height: mask.height * height,
});

const styles = StyleSheet.create({
  page: { overflow: 'hidden', borderWidth: 2, alignSelf: 'center' },
  mask: { position: 'absolute', backgroundColor: '#000000' },
  draft: { opacity: 0.6, borderWidth: 2 },
});
