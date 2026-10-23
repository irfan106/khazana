import LottieView from 'lottie-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import splash from '../../../assets/splash.json';

/** Same colour as the native splash and the icon tile, so the hand-off is invisible. */
export const SPLASH_BACKGROUND = '#0C0B0E';

const FADE_MS = 260;
/** With reduced motion, the finished logo shows for a moment instead of the animation. */
const STILL_MS = 450;

interface AnimatedSplashProps {
  /** The app underneath can be shown (session restored). */
  ready: boolean;
  /** Called once the splash has faded away; unmount it then. */
  onDone: () => void;
  /** Called once the overlay is drawn, to hide the native splash under it. */
  onShown: () => void;
}

/**
 * Launch animation drawn from the app icon: the wallet opens, the cards rise in,
 * the keyhole clicks. It plays once, then fades out as soon as the app is ready.
 */
export function AnimatedSplash({ ready, onDone, onShown }: AnimatedSplashProps) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [played, setPlayed] = useState(false);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (!reducedMotion) return;
    const timer = setTimeout(() => setPlayed(true), STILL_MS);
    return () => clearTimeout(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (!played || !ready) return;
    opacity.set(
      withTiming(0, { duration: FADE_MS }, (finished) => {
        if (finished) runOnJS(onDone)();
      }),
    );
  }, [played, ready, opacity, onDone]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const size = Math.min(width * 0.62, 280);

  return (
    <Animated.View
      pointerEvents={played && ready ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.root, style]}
      onLayout={onShown}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ width: size, height: size }}>
        <LottieView
          source={splash}
          autoPlay={!reducedMotion}
          loop={false}
          progress={reducedMotion ? 1 : undefined}
          onAnimationFinish={() => setPlayed(true)}
          resizeMode="contain"
          style={StyleSheet.absoluteFill}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: SPLASH_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
});
