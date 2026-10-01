import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { Text, useTheme } from '@/design-system';

interface ProgressSegmentsProps {
  count: number;
  /** Continuous page position (0 … count-1), e.g. scrollX / pageWidth. */
  position: SharedValue<number>;
  current: number;
}

/** "▬▬▬▬ 4/4" progress header from the reference design; fills while swiping. */
export function ProgressSegments({ count, position, current }: ProgressSegmentsProps) {
  return (
    <View style={styles.row}>
      <View style={styles.segments}>
        {Array.from({ length: count }, (_, index) => (
          <Segment key={index} index={index} position={position} />
        ))}
      </View>
      <Text variant="label" color="inkMuted" tabular>
        {current + 1}/{count}
      </Text>
    </View>
  );
}

function Segment({ index, position }: { index: number; position: SharedValue<number> }) {
  const { colors } = useTheme();
  const fillStyle = useAnimatedStyle(() => ({
    width: `${interpolate(position.get(), [index - 1, index], [0, 100], 'clamp')}%`,
  }));

  return (
    <View style={[styles.track, { backgroundColor: colors.hairline }]}>
      <Animated.View style={[styles.fill, { backgroundColor: colors.primary }, fillStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  segments: { flex: 1, flexDirection: 'row', gap: 6 },
  track: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
});
