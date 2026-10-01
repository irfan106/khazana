import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { easing } from '@/design-system';

interface CardFlipProps {
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
}

/** 3D flip between two faces (rotateY with hidden backfaces). */
export function CardFlip({ flipped, front, back }: CardFlipProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(flipped ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(flipped ? 1 : 0, { duration: reducedMotion ? 0 : 560, easing: easing.standard }),
    );
  }, [flipped, progress, reducedMotion]);

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${interpolate(progress.get(), [0, 1], [0, 180])}deg` },
    ],
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${interpolate(progress.get(), [0, 1], [180, 360])}deg` },
    ],
  }));

  return (
    <View>
      <Animated.View style={[styles.face, frontStyle]}>{front}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.face, backStyle]}>
        {back}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { backfaceVisibility: 'hidden' },
});
