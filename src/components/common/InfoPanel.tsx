import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text, useTheme } from '@/design-system';

/** Sunken rounded panel that groups detail rows. */
export function InfoPanel({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[styles.panel, { backgroundColor: colors.surfaceSunken, borderRadius: radius.lg }]}
    >
      {children}
    </View>
  );
}

/** Caption above a value line; the value line holds text plus optional icon actions. */
export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.infoRow}>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
      <View style={styles.infoValue}>{children}</View>
    </View>
  );
}

export function IconAction({
  label,
  icon: Icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress}>
      <Icon size={19} color={colors.inkMuted} strokeWidth={1.7} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 10 },
  infoRow: { gap: 4, paddingVertical: 2 },
  infoValue: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
