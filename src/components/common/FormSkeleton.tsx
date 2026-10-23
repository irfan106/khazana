import { StyleSheet, View } from 'react-native';

import { SCREEN_GUTTER, Skeleton } from '@/design-system';

/**
 * Stand-in for a form or list for the frame before it mounts, so the screen slides
 * in straight away instead of waiting for its content.
 */
export function FormSkeleton({
  rows = 5,
  hero = false,
  inset = true,
}: {
  rows?: number;
  hero?: boolean;
  /** Adds the screen gutter; off when the parent already pads its content. */
  inset?: boolean;
}) {
  return (
    <View style={[styles.wrap, inset && styles.inset]}>
      {hero && <Skeleton height={200} radius="card" />}
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={62} radius="md" />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14, paddingTop: 8 },
  inset: { paddingHorizontal: SCREEN_GUTTER },
});
