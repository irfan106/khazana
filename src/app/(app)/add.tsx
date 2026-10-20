import { router } from 'expo-router';
import {
  ChevronRight,
  CreditCard,
  FileText,
  KeyRound,
  Landmark,
  type LucideIcon,
  X,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  fadeIn,
  fadeOut,
  IconButton,
  PressableScale,
  riseIn,
  Text,
  useTheme,
} from '@/design-system';

/** "+" action sheet: choose what to add. Options spring up over a dimmed backdrop. */
export default function AddScreen() {
  const { colors, radius, shadows } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.fill}>
      <Animated.View
        entering={fadeIn(0, { duration: 220 })}
        exiting={fadeOut()}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
      >
        <Pressable accessibilityLabel="Close" style={styles.fill} onPress={() => router.back()} />
      </Animated.View>

      <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]} pointerEvents="box-none">
        <Animated.View entering={riseIn(0, { distance: 16 })}>
          <Text variant="title" style={styles.heading}>
            Add to Vaultlet
          </Text>
        </Animated.View>

        <Option
          index={1}
          icon={CreditCard}
          title="Card"
          subtitle="Credit, debit, prepaid or forex"
          onPress={() => router.replace('/cards/new')}
        />
        <Option
          index={2}
          icon={Landmark}
          title="Bank account"
          subtitle="Account number, IFSC, UPI, MPIN"
          onPress={() => router.replace('/accounts/new')}
        />
        <Option
          index={3}
          icon={KeyRound}
          title="Password"
          subtitle="Sign-ins for apps and websites"
          onPress={() => router.replace('/logins/new')}
        />
        <Option
          index={4}
          icon={FileText}
          title="Document"
          subtitle="Aadhaar, PAN, passport, licence…"
          onPress={() => router.replace('/documents/new')}
        />

        <Animated.View entering={fadeIn(0, { delay: 180 })} style={styles.close}>
          <IconButton
            icon={X}
            accessibilityLabel="Close"
            variant="primary"
            size={62}
            onPress={() => router.back()}
            style={[{ borderRadius: radius.pill }, shadows.lifted]}
          />
        </Animated.View>
      </View>
    </View>
  );
}

function Option({
  index,
  icon: Icon,
  title,
  subtitle,
  onPress,
}: {
  index: number;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const { colors, radius, shadows } = useTheme();
  return (
    <Animated.View entering={riseIn(index, { distance: 24, stagger: 60 })}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Add ${title.toLowerCase()}`}
        haptic="light"
        onPress={onPress}
        style={[
          styles.option,
          { backgroundColor: colors.surfaceStrong, borderRadius: radius.lg },
          shadows.floating,
        ]}
      >
        <View style={[styles.optionIcon, { backgroundColor: colors.primarySoft }]}>
          <Icon size={24} color={colors.primary} strokeWidth={1.6} />
        </View>
        <View style={styles.optionText}>
          <Text variant="headline">{title}</Text>
          <Text variant="caption" color="inkMuted">
            {subtitle}
          </Text>
        </View>
        <ChevronRight size={20} color={colors.inkSubtle} strokeWidth={1.7} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { position: 'absolute', left: 20, right: 20, bottom: 0, gap: 12 },
  // Always sits on the dark backdrop, in both themes.
  heading: { marginBottom: 8, paddingHorizontal: 4, color: '#FFFFFF' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  optionIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: 2 },
  close: { alignItems: 'center', marginTop: 12 },
});
