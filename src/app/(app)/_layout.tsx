import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="add"
        options={{ presentation: 'transparentModal', animation: 'fade', gestureEnabled: true }}
      />
    </Stack>
  );
}
