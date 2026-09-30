import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from '../theme';
import { PRESS_SCALE, spring } from '../tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed. Defaults to the design-system press scale. */
  scaleTo?: number;
  /** Haptic on press-in. 'none' to disable. */
  haptic?: 'selection' | 'light' | 'medium' | 'none';
}

/** Base for every tappable surface: spring scale-down + haptic tick. */
export function PressableScale({
  children,
  style,
  scaleTo = PRESS_SCALE,
  haptic = 'selection',
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const { haptics } = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(event) => {
        if (!reducedMotion) scale.set(withSpring(scaleTo, spring.snappy));
        if (haptic === 'selection') haptics.selection();
        else if (haptic !== 'none') haptics.impact(haptic);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withSpring(1, spring.snappy));
        onPressOut?.(event);
      }}
      style={[animatedStyle, style, disabled && { opacity: 0.5 }]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
