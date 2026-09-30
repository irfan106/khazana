import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PrivacyShield, SessionManager } from '@/components/security';
import { ThemeProvider, ToastProvider, useDesignSystemFonts } from '@/design-system';
import { useSettingsStore } from '@/stores/settingsStore';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 250, fade: true });

export default function RootLayout() {
  const fontsReady = useDesignSystemFonts();
  const themePreference = useSettingsStore((state) => state.themePreference);
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled);

  // Local-only data: no refetch-on-focus/network semantics needed.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false },
        },
      }),
  );

  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider preference={themePreference} hapticsEnabled={hapticsEnabled}>
            <ToastProvider>
              <QueryClientProvider client={queryClient}>
                <SessionManager />
                <Stack screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }} />
                <PrivacyShield />
              </QueryClientProvider>
            </ToastProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
