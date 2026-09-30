import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  type DimensionValue,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../theme';
import type { RadiusToken } from '../tokens';

export interface SkeletonProps {
  width?: DimensionValue;
  height: number;
  radius?: RadiusToken;
  style?: StyleProp<ViewStyle>;
}

/** Placeholder block with a sweeping shimmer. */
export function Skeleton({
  width = '100%',
  height,
  radius: radiusToken = 'sm',
  style,
}: SkeletonProps) {
  const { colors, radius } = useTheme();
  const reducedMotion = useReducedMotion();
  const [measured, setMeasured] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    sweep.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) }), -1));
  }, [reducedMotion, sweep]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -measured + sweep.get() * measured * 2 }],
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={[
        styles.base,
        { width, height, borderRadius: radius[radiusToken], backgroundColor: colors.surfaceSunken },
        style,
      ]}
    >
      {measured > 0 && !reducedMotion && (
        <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]}>
          <LinearGradient
            colors={['transparent', colors.shimmer, 'transparent']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
});
