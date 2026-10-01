import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Button, Text, useTheme } from '@/design-system';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Invitation, not an apology: floating icon + headline + one line + CTA. */
export function EmptyState({ icon: Icon, title, body, actionLabel, onAction }: EmptyStateProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const float = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    float.set(
      withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [float, reducedMotion]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * float.get() }] }));

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.iconWrap,
          { backgroundColor: colors.primarySoft, borderColor: colors.glassBorder },
          iconStyle,
        ]}
      >
        <Icon size={30} color={colors.primary} strokeWidth={1.6} />
      </Animated.View>
      <Text variant="headline" align="center">
        {title}
      </Text>
      <Text color="inkMuted" align="center" style={styles.body}>
        {body}
      </Text>
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} style={styles.action} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 16 },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
    marginBottom: 8,
  },
  body: { maxWidth: 300 },
  action: { marginTop: 12 },
});
