import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from '../theme';
import type { ColorTokens, TypographyVariant } from '../tokens';

type InkColor =
  | 'ink'
  | 'inkMuted'
  | 'inkSubtle'
  | 'inkInverse'
  | 'primary'
  | 'onPrimary'
  | 'success'
  | 'warning'
  | 'danger';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: InkColor;
  align?: TextStyle['textAlign'];
  /** Tabular digits — use for amounts, card numbers, dates. */
  tabular?: boolean;
  uppercase?: boolean;
}

export function Text({
  variant = 'body',
  color = 'ink',
  align,
  tabular,
  uppercase,
  style,
  ...rest
}: TextProps) {
  const { typography, colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={1.3}
      style={[
        typography[variant],
        { color: colors[color satisfies keyof ColorTokens] },
        align != null && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        uppercase && { textTransform: 'uppercase' },
        style,
      ]}
      {...rest}
    />
  );
}
