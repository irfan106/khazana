import { BlurView } from 'expo-blur';
import type { ReactNode, RefObject } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import type { RadiusToken } from '../tokens';

export interface GlassSurfaceProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: RadiusToken;
  /** Blur strength (iOS always; Android only with `blurTarget`). */
  intensity?: number;
  /**
   * Android blurs only content inside a `BlurTargetView`. Pass its ref for real blur;
   * without it Android renders a frosted translucent fill instead.
   */
  blurTarget?: RefObject<View | null>;
  elevation?: 'none' | 'soft' | 'lifted' | 'floating';
  /** Use the opaque surface instead of frosted glass. */
  solid?: boolean;
}

/** Frosted-glass panel: blur + tint + light hairline edge. */
export function GlassSurface({
  children,
  style,
  radius: radiusToken = 'lg',
  intensity = 40,
  blurTarget,
  elevation = 'soft',
  solid = false,
}: GlassSurfaceProps) {
  const { colors, radius, shadows, isDark } = useTheme();
  const borderRadius = radius[radiusToken];
  const canBlur = !solid && (Platform.OS === 'ios' || blurTarget != null);

  return (
    <View style={[{ borderRadius }, shadows[elevation], style]}>
      <View style={[StyleSheet.absoluteFill, styles.clip, { borderRadius }]}>
        {canBlur && (
          <BlurView
            blurTarget={blurTarget}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={intensity}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: solid ? colors.surfaceStrong : colors.surface,
              borderRadius,
              borderWidth: StyleSheet.hairlineWidth * 2,
              borderColor: colors.glassBorder,
            },
          ]}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
});
