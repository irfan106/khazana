import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import {
  type ColorTokens,
  darkColors,
  lightColors,
  makeShadows,
  radius,
  type ShadowTokens,
  spacing,
  typography,
} from '../tokens';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export interface ThemeHaptics {
  /** Light tick — selection changes, pressables. */
  selection: () => void;
  impact: (strength?: 'light' | 'medium' | 'heavy') => void;
  notify: (type: 'success' | 'warning' | 'error') => void;
}

export interface Theme {
  scheme: ColorScheme;
  isDark: boolean;
  colors: ColorTokens;
  shadows: ShadowTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  haptics: ThemeHaptics;
}

const ThemeContext = createContext<Theme | null>(null);

const impactStyles = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
} as const;

const notificationTypes = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
} as const;

const noop = () => {};
const silentHaptics: ThemeHaptics = { selection: noop, impact: noop, notify: noop };
const liveHaptics: ThemeHaptics = {
  selection: () => void Haptics.selectionAsync().catch(noop),
  impact: (strength = 'light') => void Haptics.impactAsync(impactStyles[strength]).catch(noop),
  notify: (type) => void Haptics.notificationAsync(notificationTypes[type]).catch(noop),
};

interface ThemeProviderProps {
  children: ReactNode;
  /** User preference; 'system' follows the OS appearance. */
  preference?: ThemePreference;
  hapticsEnabled?: boolean;
}

export function ThemeProvider({
  children,
  preference = 'system',
  hapticsEnabled = true,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const theme = useMemo<Theme>(() => {
    const isDark = scheme === 'dark';
    const colors = isDark ? darkColors : lightColors;
    return {
      scheme,
      isDark,
      colors,
      shadows: makeShadows(colors.shadow, isDark),
      spacing,
      radius,
      typography,
      haptics: hapticsEnabled ? liveHaptics : silentHaptics,
    };
  }, [scheme, hapticsEnabled]);

  // Root view color shows during transitions / keyboard animations — keep it on-canvas.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.canvas).catch(noop);
  }, [theme.colors.canvas]);

  return (
    <ThemeContext.Provider value={theme}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside <ThemeProvider>.');
  }
  return theme;
}
