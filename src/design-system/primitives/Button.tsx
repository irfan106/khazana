import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useTheme } from '../theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'glass' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const heights: Record<ButtonSize, number> = { sm: 40, md: 52, lg: 58 };
const paddings: Record<ButtonSize, number> = { sm: 16, md: 24, lg: 28 };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  accessibilityHint,
}: ButtonProps) {
  const { colors, radius, shadows } = useTheme();

  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: 'transparent' },
    glass: { bg: colors.surface, fg: colors.ink, border: colors.glassBorder },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
    danger: { bg: colors.danger, fg: colors.inkInverse, border: 'transparent' },
  }[variant];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      haptic={variant === 'primary' || variant === 'danger' ? 'light' : 'selection'}
      onPress={onPress}
      style={[
        styles.base,
        {
          height: heights[size],
          paddingHorizontal: paddings[size],
          borderRadius: radius.pill,
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        variant === 'primary' && shadows.soft,
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <ActivityIndicator color={palette.fg} />
          </Animated.View>
        ) : (
          <>
            {Icon && <Icon color={palette.fg} size={size === 'sm' ? 16 : 18} strokeWidth={1.8} />}
            <Text
              variant={size === 'sm' ? 'label' : 'bodyStrong'}
              style={{ color: palette.fg }}
              numberOfLines={1}
            >
              {label}
            </Text>
          </>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  fullWidth: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
