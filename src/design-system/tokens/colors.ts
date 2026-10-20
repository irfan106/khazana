/**
 * Semantic color tokens. Components read these via `useTheme().colors` — never raw hex.
 * Light: misty blue-grey canvas, navy primary, frosted white glass.
 * Dark: neutral black, frosted white glass, silver-white accent.
 */
export interface ColorTokens {
  /** Screen background (top of gradient). */
  canvas: string;
  /** Screen background (bottom of gradient). */
  canvasDeep: string;
  /** Frosted glass fill (used over canvas). */
  surface: string;
  /** Opaque raised surface (sheets, inputs). */
  surfaceStrong: string;
  /** Recessed wells (progress tracks, pressed rows). */
  surfaceSunken: string;
  /** Track of an "off" switch — must stay visible on glass panels. */
  switchOff: string;
  /** Glass hairline border (light edge). */
  glassBorder: string;
  /** Neutral divider. */
  hairline: string;

  ink: string;
  inkMuted: string;
  inkSubtle: string;
  inkInverse: string;

  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primarySoft: string;

  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;

  /** Modal / sheet backdrop. */
  backdrop: string;
  /** Shadow base color (hex). */
  shadow: string;
  /** Skeleton shimmer highlight. */
  shimmer: string;
}

export const lightColors: ColorTokens = {
  canvas: '#EEF2F7',
  canvasDeep: '#C9D3E1',
  surface: 'rgba(255,255,255,0.62)',
  surfaceStrong: '#FFFFFF',
  surfaceSunken: 'rgba(15,27,45,0.06)',
  switchOff: 'rgba(15,27,45,0.06)',
  glassBorder: 'rgba(255,255,255,0.75)',
  hairline: 'rgba(15,27,45,0.08)',

  ink: '#0F1B2D',
  inkMuted: '#6B7A90',
  inkSubtle: '#9AA6B8',
  inkInverse: '#FFFFFF',

  primary: '#2F4A7A',
  primaryPressed: '#243B63',
  onPrimary: '#FFFFFF',
  primarySoft: 'rgba(47,74,122,0.10)',

  success: '#2F8F6B',
  successSoft: 'rgba(47,143,107,0.12)',
  warning: '#C98A2B',
  warningSoft: 'rgba(201,138,43,0.14)',
  danger: '#C2493D',
  dangerSoft: 'rgba(194,73,61,0.12)',

  backdrop: 'rgba(15,27,45,0.35)',
  shadow: '#2F4A7A',
  shimmer: 'rgba(255,255,255,0.7)',
};

export const darkColors: ColorTokens = {
  // Neutral black, no blue cast; panels are frosted white glass with a faint light edge.
  canvas: '#050506',
  canvasDeep: '#0E0E10',
  surface: 'rgba(255,255,255,0.07)',
  surfaceStrong: '#18181A',
  surfaceSunken: 'rgba(255,255,255,0.05)',
  switchOff: 'rgba(255,255,255,0.22)',
  glassBorder: 'rgba(255,255,255,0.12)',
  hairline: 'rgba(255,255,255,0.08)',

  ink: '#F5F5F7',
  inkMuted: '#A1A1A6',
  inkSubtle: '#6E6E73',
  inkInverse: '#0A0A0B',

  // Silver-white accent: primary buttons are white with black text.
  primary: '#F2F2F4',
  primaryPressed: '#D4D4D8',
  onPrimary: '#0A0A0B',
  primarySoft: 'rgba(255,255,255,0.10)',

  success: '#4CD38A',
  successSoft: 'rgba(76,211,138,0.14)',
  warning: '#E3AE5B',
  warningSoft: 'rgba(227,174,91,0.14)',
  danger: '#E8776B',
  dangerSoft: 'rgba(232,119,107,0.14)',

  backdrop: 'rgba(0,0,0,0.6)',
  shadow: '#000000',
  shimmer: 'rgba(255,255,255,0.06)',
};
