import { Stack } from 'expo-router';

import { StepUpHost } from '@/components/security';
import { useReminderSync } from '@/hooks/useReminders';
import { useVaultPrime } from '@/hooks/useVaultPrime';

export default function AppLayout() {
  // First: screens below render with their data already in place.
  useVaultPrime();
  useReminderSync();

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="cards/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="cards/scan"
          options={{ animation: 'fade', contentStyle: { backgroundColor: '#05080F' } }}
        />
        <Stack.Screen name="cards/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="cards/[id]/benefit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="cards/[id]/milestone" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="cards/[id]/lost" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="best-card" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="documents/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="documents/[id]/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="documents/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="documents/[id]/share" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="bundles/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="bundles/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="bundles/[id]/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="bundles/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="documents/[id]/file/[fileId]"
          options={{ animation: 'fade', contentStyle: { backgroundColor: '#05080F' } }}
        />
        <Stack.Screen name="accounts/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="accounts/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="accounts/[id]/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="accounts/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="logins/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="logins/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="logins/[id]/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="logins/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="search" options={{ animation: 'fade_from_bottom' }} />
        <Stack.Screen name="reminders" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="tidy" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="family/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="family/sort" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings/backup" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings/change-pin" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="add"
          options={{ presentation: 'transparentModal', animation: 'fade', gestureEnabled: true }}
        />
      </Stack>
      {/* Vault PIN prompt for step-up checks, over any screen or sheet. */}
      <StepUpHost />
    </>
  );
}
