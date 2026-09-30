import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import type { SpacingToken } from '../tokens';

export interface DividerProps {
  /** Vertical margin around the line. */
  spacing?: SpacingToken;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

export function Divider({ spacing: spacingToken = 'none', inset = 0, style }: DividerProps) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        {
          height: StyleSheet.hairlineWidth,
          backgroundColor: colors.hairline,
          marginVertical: spacing[spacingToken],
          marginLeft: inset,
        },
        style,
      ]}
    />
  );
}
