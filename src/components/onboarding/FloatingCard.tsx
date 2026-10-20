import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  SensorType,
  type SharedValue,
  useAnimatedSensor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { CardFace, type CardFaceData } from '@/components/cards/CardFace';
import { type CardTheme, cardThemeList } from '@/design-system';

interface FloatingCardProps {
  width: number;
  /** Continuous page position — cross-fades between one card theme per slide. */
  position: SharedValue<number>;
  themes: CardTheme[];
}

/**
 * Onboarding hero: an isometric card that bobs gently and leans with the phone.
 * Each slide's theme cross-fades in as the user swipes.
 */
export function FloatingCard({ width, position, themes }: FloatingCardProps) {
  const reducedMotion = useReducedMotion();
  const bob = useSharedValue(0);
  const rotation = useAnimatedSensor(SensorType.ROTATION, { interval: 20 });

  useEffect(() => {
    if (reducedMotion) return;
    bob.set(
      withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [bob, reducedMotion]);

  const floatStyle = useAnimatedStyle(() => {
    const { pitch, roll } = rotation.sensor.get();
    // Small, clamped lean: feels alive without being distracting.
    const tiltX = reducedMotion ? 0 : Math.max(-6, Math.min(6, roll * 12));
    const tiltY = reducedMotion ? 0 : Math.max(-6, Math.min(6, (pitch - 0.6) * 10));
    return {
      transform: [
        { perspective: 900 },
        { translateY: interpolate(bob.get(), [0, 1], [0, -12]) },
        { rotateX: `${48 + tiltY}deg` },
        { rotateZ: `${-32 + tiltX}deg` },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(bob.get(), [0, 1], [0.35, 0.2]),
    transform: [{ scaleX: interpolate(bob.get(), [0, 1], [1, 0.9]) }],
  }));

  const cardWidth = width * 0.78;

  return (
    <View style={[styles.stage, { height: width * 0.85 }]}>
      <Animated.View style={[styles.shadow, { width: cardWidth * 0.8 }, shadowStyle]} />
      <Animated.View style={floatStyle}>
        {themes.map((theme, index) => (
          <ThemeLayer key={theme.id} index={index} position={position} last={index === 0}>
            <CardFace data={DEMO_CARD} theme={theme} width={cardWidth} />
          </ThemeLayer>
        ))}
      </Animated.View>
    </View>
  );
}

function ThemeLayer({
  index,
  position,
  last,
  children,
}: {
  index: number;
  position: SharedValue<number>;
  last: boolean;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(position.get(), [index - 0.6, index, index + 0.6], [0, 1, 0], 'clamp'),
  }));
  // First layer stays in flow to size the container; the rest overlay it.
  return (
    <Animated.View style={[!last && StyleSheet.absoluteFill, style]}>{children}</Animated.View>
  );
}

const DEMO_CARD: CardFaceData = { issuer: 'Vaultlet', network: 'visa', last4: '4125' };

export const ONBOARDING_THEMES: CardTheme[] = [
  cardThemeList[0]!, // frost
  cardThemeList[3]!, // aurora
  cardThemeList[4]!, // emerald
  cardThemeList[1]!, // midnight
];

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  shadow: {
    position: 'absolute',
    bottom: '12%',
    height: 28,
    borderRadius: 40,
    backgroundColor: 'rgba(47,74,122,0.45)',
    filter: 'blur(18px)',
  },
});
