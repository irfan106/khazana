import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { PressableScale } from './PressableScale';

export interface IconButtonProps {
  icon: LucideIcon;
  /** Required: icon-only buttons need a spoken label. */
  accessibilityLabel: string;
  onPress?: () => void;
  variant?: 'glass' | 'primary' | 'ghost';
  size?: number;
  /** Small red dot (e.g. unread reminders). */
  badge?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Round icon button (header back / bell, card action row). */
export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  variant = 'glass',
  size = 48,
  badge = false,
  disabled,
  style,
}: IconButtonProps) {
  const { colors, shadows } = useTheme();

  const palette = {
    glass: { bg: colors.surface, fg: colors.ink, border: colors.glassBorder },
    primary: { bg: colors.primary, fg: colors.onPrimary, border: 'transparent' },
    ghost: { bg: 'transparent', fg: colors.ink, border: 'transparent' },
  }[variant];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.92}
      hitSlop={8}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        variant !== 'ghost' && shadows.soft,
        style,
      ]}
    >
      <Icon color={palette.fg} size={Math.round(size * 0.42)} strokeWidth={1.7} />
      {badge && (
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.danger, borderColor: colors.surfaceStrong },
          ]}
        />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  badge: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
