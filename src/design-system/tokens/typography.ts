import type { TextStyle } from 'react-native';

/**
 * Manrope, loaded per weight. Android ignores `fontWeight` for custom fonts,
 * so every variant names its exact family.
 */
export const fontFamily = {
  extraLight: 'Manrope_200ExtraLight',
  light: 'Manrope_300Light',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

type Variant = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing'>;

export const typography = {
  /** Hero headings ("Your Card Your Control"). */
  display: { fontFamily: fontFamily.light, fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  /** Screen titles. */
  title: { fontFamily: fontFamily.light, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  /** Section / card headings. */
  headline: { fontFamily: fontFamily.medium, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  /** Large figures (balances). */
  figure: { fontFamily: fontFamily.regular, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: { fontFamily: fontFamily.semiBold, fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  label: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 18, letterSpacing: 0 },
  caption: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  overline: { fontFamily: fontFamily.semiBold, fontSize: 11, lineHeight: 14, letterSpacing: 1.2 },
} as const satisfies Record<string, Variant>;

export type TypographyVariant = keyof typeof typography;
