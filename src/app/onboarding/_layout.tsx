import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        // No swiping back into a half-finished PIN flow.
        gestureEnabled: false,
      }}
    />
  );
}
