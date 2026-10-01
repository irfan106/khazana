import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs';
import { CreditCard, FileText, House, type LucideIcon, Plus, Settings } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface, PressableScale, spring, useTheme } from '@/design-system';

const ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: House, label: 'Home' },
  cards: { icon: CreditCard, label: 'Cards' },
  documents: { icon: FileText, label: 'Documents' },
  settings: { icon: Settings, label: 'Settings' },
};

interface TabBarProps extends BottomTabBarProps {
  onAdd: () => void;
}

/** Floating glass pill with a raised centre "+" (reference design). */
export function TabBar({ state, navigation, onAdd }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, shadows } = useTheme();
  const half = Math.ceil(state.routes.length / 2);

  const renderTab = (route: (typeof state.routes)[number], index: number) => {
    const config = ICONS[route.name];
    if (!config) return null;
    const focused = state.index === index;
    return (
      <TabItem
        key={route.key}
        icon={config.icon}
        label={config.label}
        focused={focused}
        onPress={() => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        }}
      />
    );
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { paddingBottom: Math.max(insets.bottom, 12) }]}
    >
      <GlassSurface radius="pill" elevation="floating" intensity={70} style={styles.bar}>
        {state.routes.slice(0, half).map((route, i) => renderTab(route, i))}
        <View style={styles.addSlot}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Add card or document"
            haptic="medium"
            scaleTo={0.9}
            onPress={onAdd}
            style={[styles.addButton, { backgroundColor: colors.primary }, shadows.lifted]}
          >
            <Plus size={28} color={colors.onPrimary} strokeWidth={1.8} />
          </PressableScale>
        </View>
        {state.routes.slice(half).map((route, i) => renderTab(route, i + half))}
      </GlassSurface>
    </View>
  );
}

function TabItem({
  icon: Icon,
  label,
  focused,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  focused: boolean;
  onPress: () => void;
}) {
  const { colors, typography } = useTheme();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.set(withSpring(focused ? 1 : 0, spring.snappy));
  }, [focused, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -2 * progress.get() }, { scale: 1 + 0.08 * progress.get() }],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.get(), [0, 1], [colors.inkMuted, colors.primary]),
  }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: progress.get() }],
  }));

  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.92}
      style={styles.tab}
    >
      <Animated.View style={iconStyle}>
        <Icon
          size={22}
          color={focused ? colors.primary : colors.inkMuted}
          strokeWidth={focused ? 2 : 1.6}
        />
      </Animated.View>
      <Animated.Text style={[typography.caption, styles.label, labelStyle]} numberOfLines={1}>
        {label}
      </Animated.Text>
      <Animated.View style={[styles.dot, { backgroundColor: colors.primary }, dotStyle]} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 72,
    paddingHorizontal: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  label: { fontSize: 11 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  addSlot: { width: 76, alignItems: 'center' },
  addButton: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
  },
});

/** Space screens should leave at the bottom so content clears the floating bar. */
export const TAB_BAR_CLEARANCE = 110;
