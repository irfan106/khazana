import {
  ChevronRight,
  CreditCard,
  Gift,
  Landmark,
  type LucideIcon,
  Plane,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { GlassSurface, PressableScale, riseIn, Text, useTheme } from '@/design-system';
import type { CardKind } from '@/interfaces';

const OPTIONS: { kind: CardKind; icon: LucideIcon; title: string; subtitle: string }[] = [
  {
    kind: 'credit',
    icon: CreditCard,
    title: 'Credit card',
    subtitle: 'Limit, bill and due-date reminders',
  },
  {
    kind: 'debit',
    icon: Landmark,
    title: 'Debit card',
    subtitle: 'ATM PIN and the bank account it uses',
  },
  { kind: 'prepaid', icon: Gift, title: 'Prepaid card', subtitle: 'Gift, wallet and meal cards' },
  { kind: 'forex', icon: Plane, title: 'Forex card', subtitle: 'Travel cards in other currencies' },
];

/** First step of adding a card: what kind it is decides which fields follow. */
export function CardKindPicker({ onPick }: { onPick: (kind: CardKind) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      <Animated.View entering={riseIn(0)}>
        <Text variant="title">What are you adding?</Text>
      </Animated.View>
      {OPTIONS.map(({ kind, icon: Icon, title, subtitle }, index) => (
        <Animated.View key={kind} entering={riseIn(index + 1, { stagger: 50 })}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={title}
            haptic="light"
            scaleTo={0.97}
            onPress={() => onPick(kind)}
          >
            <GlassSurface style={styles.option}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Icon size={22} color={colors.primary} strokeWidth={1.6} />
              </View>
              <View style={styles.text}>
                <Text variant="headline">{title}</Text>
                <Text variant="caption" color="inkMuted">
                  {subtitle}
                </Text>
              </View>
              <ChevronRight size={20} color={colors.inkSubtle} strokeWidth={1.7} />
            </GlassSurface>
          </PressableScale>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
