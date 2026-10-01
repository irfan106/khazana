import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="cards/new" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="cards/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="documents/new" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="documents/[id]/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="documents/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen
        name="documents/[id]/file/[fileId]"
        options={{ animation: 'fade', contentStyle: { backgroundColor: '#05080F' } }}
      />
      <Stack.Screen
        name="add"
        options={{ presentation: 'transparentModal', animation: 'fade', gestureEnabled: true }}
      />
    </Stack>
  );
}
