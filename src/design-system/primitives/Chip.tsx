import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from '../theme';
import { spring } from '../tokens';
import { PressableScale } from './PressableScale';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
}

/** Selectable pill (filters, categories). Fill cross-fades on selection. */
export function Chip({ label, selected = false, onPress, icon: Icon }: ChipProps) {
  const { colors, typography } = useTheme();
  const progress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.set(withSpring(selected ? 1 : 0, spring.snappy));
  }, [selected, progress]);

  const containerStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [colors.surface, colors.primary]),
    borderColor: interpolateColor(progress.get(), [0, 1], [colors.glassBorder, colors.primary]),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.get(), [0, 1], [colors.ink, colors.onPrimary]),
  }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.94}
    >
      <Animated.View style={[styles.chip, containerStyle]}>
        {Icon && (
          <Icon size={15} strokeWidth={1.8} color={selected ? colors.onPrimary : colors.ink} />
        )}
        <Animated.Text style={[typography.label, labelStyle]} maxFontSizeMultiplier={1.3}>
          {label}
        </Animated.Text>
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
});
