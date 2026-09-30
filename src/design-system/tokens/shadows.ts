import type { ViewStyle } from 'react-native';

/**
 * Cross-platform shadows via the `boxShadow` style prop (New Architecture).
 * Built from the theme's shadow color so dark mode gets deeper, neutral shadows.
 */
export function makeShadows(shadowColor: string, isDark: boolean) {
  const tint = (alpha: number) => hexToRgba(shadowColor, isDark ? alpha * 2.2 : alpha);
  return {
    none: {} as ViewStyle,
    soft: { boxShadow: `0px 8px 24px ${tint(0.1)}` } as ViewStyle,
    lifted: { boxShadow: `0px 18px 40px ${tint(0.16)}` } as ViewStyle,
    floating: { boxShadow: `0px 24px 60px ${tint(0.22)}, 0px 4px 12px ${tint(0.08)}` } as ViewStyle,
  };
}

export type ShadowTokens = ReturnType<typeof makeShadows>;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.min(alpha, 1).toFixed(3)})`;
}
