import { BlurView } from 'expo-blur';
import { ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Text, useTheme } from '@/design-system';
import { useAppObscured } from '@/hooks/useAppObscured';

/**
 * Covers the whole app while it's not in the foreground so the OS app-switcher
 * snapshot never shows card numbers or documents.
 */
export function PrivacyShield() {
  const obscured = useAppObscured();
  const { colors, isDark } = useTheme();

  if (!obscured) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(80)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.shield]}
    >
      <BlurView intensity={80} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      {/* Opaque layer: Android without a blur target would otherwise show content through. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas }]} />
      <View style={styles.content}>
        <ShieldCheck size={44} color={colors.primary} strokeWidth={1.5} />
        <Text variant="title">Vaultlet</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shield: { zIndex: 9999, elevation: 9999 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
