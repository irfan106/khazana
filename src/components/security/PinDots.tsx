import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { spring, useTheme } from '@/design-system';

interface PinDotsProps {
  length: number;
  filled: number;
  /** Increment to trigger the error shake. */
  errorKey?: number;
  tone?: 'default' | 'error' | 'success';
}

export function PinDots({ length, filled, errorKey = 0, tone = 'default' }: PinDotsProps) {
  const shake = useSharedValue(0);

  useEffect(() => {
    if (errorKey === 0) return;
    shake.set(
      withSequence(
        withTiming(-14, { duration: 45 }),
        withTiming(14, { duration: 45 }),
        withTiming(-10, { duration: 45 }),
        withTiming(10, { duration: 45 }),
        withTiming(-4, { duration: 45 }),
        withTiming(0, { duration: 45 }),
      ),
    );
  }, [errorKey, shake]);

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  return (
    <Animated.View
      style={[styles.row, rowStyle]}
      accessibilityRole="text"
      accessibilityLabel={`${filled} of ${length} digits entered`}
    >
      {Array.from({ length }, (_, index) => (
        <Dot key={index} filled={index < filled} tone={tone} />
      ))}
    </Animated.View>
  );
}

function Dot({ filled, tone }: { filled: boolean; tone: PinDotsProps['tone'] }) {
  const { colors } = useTheme();
  const fill = useSharedValue(filled ? 1 : 0);

  useEffect(() => {
    fill.set(
      filled
        ? withSequence(withSpring(1.25, spring.snappy), withSpring(1, spring.snappy))
        : withTiming(0, { duration: 120 }),
    );
  }, [filled, fill]);

  const color =
    tone === 'error' ? colors.danger : tone === 'success' ? colors.success : colors.primary;

  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fill.get() }],
    opacity: Math.min(fill.get(), 1),
  }));

  return (
    <View style={[styles.dot, { borderColor: filled ? color : colors.inkSubtle }]}>
      <Animated.View style={[styles.inner, { backgroundColor: color }, innerStyle]} />
    </View>
  );
}

const DOT = 16;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 18, justifyContent: 'center' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { width: DOT, height: DOT, borderRadius: DOT / 2 },
});
