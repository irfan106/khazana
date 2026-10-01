import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  clamp,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

interface ZoomableImageProps {
  uri: string;
  width: number;
  height: number;
}

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
const SETTLE = { duration: 220 };

/** Pinch / pan / double-tap zoom for a decrypted image. Never disk-cached. */
export function ZoomableImage({ uri, width, height }: ZoomableImageProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const bound = (value: number, size: number, s: number) => {
    'worklet';
    const limit = ((s - 1) * size) / 2;
    return clamp(value, -limit, limit);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      const next = clamp(savedScale.get() * event.scale, 0.8, MAX_SCALE);
      scale.set(next);
      x.set(bound(savedX.get(), width, next));
      y.set(bound(savedY.get(), height, next));
    })
    .onEnd(() => {
      const settled = clamp(scale.get(), 1, MAX_SCALE);
      scale.set(withTiming(settled, SETTLE));
      x.set(withTiming(bound(x.get(), width, settled), SETTLE));
      y.set(withTiming(bound(y.get(), height, settled), SETTLE));
      savedScale.set(settled);
      savedX.set(bound(x.get(), width, settled));
      savedY.set(bound(y.get(), height, settled));
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate((event) => {
      if (scale.get() <= 1) return;
      x.set(bound(savedX.get() + event.translationX, width, scale.get()));
      y.set(bound(savedY.get() + event.translationY, height, scale.get()));
    })
    .onEnd(() => {
      savedX.set(x.get());
      savedY.set(y.get());
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      const zoomIn = scale.get() <= 1.01;
      const target = zoomIn ? DOUBLE_TAP_SCALE : 1;
      // Zoom towards the tapped point.
      const nextX = zoomIn ? bound((width / 2 - event.x) * (target - 1), width, target) : 0;
      const nextY = zoomIn ? bound((height / 2 - event.y) * (target - 1), height, target) : 0;
      scale.set(withTiming(target, SETTLE));
      x.set(withTiming(nextX, SETTLE));
      y.set(withTiming(nextY, SETTLE));
      savedScale.set(target);
      savedX.set(nextX);
      savedY.set(nextY);
    });

  const gesture = Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan));

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height }} collapsable={false}>
        <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
          <Image
            source={{ uri }}
            cachePolicy="none"
            contentFit="contain"
            style={StyleSheet.absoluteFill}
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
