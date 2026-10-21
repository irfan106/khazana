import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PrivacyShield, SessionManager } from '@/components/security';
import { IS_DEV_VARIANT } from '@/constants/config';
import { ThemeProvider, ToastProvider, useDesignSystemFonts } from '@/design-system';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 300, fade: true });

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

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider preference={themePreference} hapticsEnabled={hapticsEnabled}>
            <ToastProvider>
              <QueryClientProvider client={queryClient}>
                <SessionManager />
                <RootNavigator />
                <PrivacyShield />
              </QueryClientProvider>
            </ToastProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Session status decides which part of the app exists at all:
 * onboarding → lock screen → app. Protected groups unmount entirely when their
 * guard flips, so no vault screen can linger behind the lock screen.
 */
function RootNavigator() {
  const status = useSessionStore((state) => state.status);

  useEffect(() => {
    if (status !== 'booting') SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  if (status === 'booting') return null;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Protected guard={status === 'needs-setup' || status === 'onboarding'}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'locked'}>
        <Stack.Screen name="lock" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'unlocked'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={IS_DEV_VARIANT}>
        <Stack.Screen name="dev/playground" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev/diagnostics" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev/card-looks" options={{ animation: 'slide_from_right' }} />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
