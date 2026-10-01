import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs';
import { CreditCard, FileText, House, type LucideIcon, Plus, Settings } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { PressableScale, spring, useTheme } from '@/design-system';

const ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: House, label: 'Home' },
  cards: { icon: CreditCard, label: 'Cards' },
  documents: { icon: FileText, label: 'Docs' },
  settings: { icon: Settings, label: 'Settings' },
};

interface TabBarProps extends BottomTabBarProps {
  onAdd: () => void;
}

const BAR_HEIGHT = 72;
const BUTTON_SIZE = 62;
/** Ring of bar surface around the "+" button. */
const HUMP_GAP = 6;
/** Width of the smooth shoulders where the bar rises into the hump. */
const HUMP_SHOULDER = 18;
/** Button centre sits this far below the bar's top edge. */
const BUTTON_TOP_OFFSET = 16;
/** Radius of the dome that wraps over the button. */
const HUMP_R = BUTTON_SIZE / 2 + HUMP_GAP;
/** How far the dome rises above the bar's top edge (drawing extends upward). */
const HUMP_RISE = HUMP_R - BUTTON_TOP_OFFSET;

/**
 * Pill whose top edge rises into a dome that wraps over the centre button.
 * Coordinates are shifted down by HUMP_RISE so the dome fits inside the SVG.
 */
function humpedBarPath(width: number, height: number): string {
  const top = HUMP_RISE;
  const r = height / 2;
  const cx = width / 2;
  const cy = top + BUTTON_TOP_OFFSET;
  const left = cx - HUMP_R - HUMP_SHOULDER;
  const right = cx + HUMP_R + HUMP_SHOULDER;
  return [
    `M ${r} ${top}`,
    `L ${left} ${top}`,
    // Shoulder: leave the top edge flat, arrive vertical at the dome's side.
    `C ${left + HUMP_SHOULDER * 0.7} ${top} ${cx - HUMP_R} ${cy + 6} ${cx - HUMP_R} ${cy}`,
    `A ${HUMP_R} ${HUMP_R} 0 0 1 ${cx + HUMP_R} ${cy}`,
    `C ${cx + HUMP_R} ${cy + 6} ${right - HUMP_SHOULDER * 0.7} ${top} ${right} ${top}`,
    `L ${width - r} ${top}`,
    `A ${r} ${r} 0 0 1 ${width - r} ${top + height}`,
    `L ${r} ${top + height}`,
    `A ${r} ${r} 0 0 1 ${r} ${top}`,
    'Z',
  ].join(' ');
}

/** Floating bar whose top edge domes up over the centre "+". */
export function TabBar({ state, navigation, onAdd }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, shadows, isDark } = useTheme();
  const [barWidth, setBarWidth] = useState(0);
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
      style={[styles.host, { paddingBottom: tabBarBottomPadding(insets.bottom) }]}
    >
      <View style={styles.bar} onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}>
        {barWidth > 0 && (
          <Svg
            width={barWidth}
            height={BAR_HEIGHT + HUMP_RISE + 1}
            style={styles.barShape}
            pointerEvents="none"
          >
            <Path
              d={humpedBarPath(barWidth, BAR_HEIGHT)}
              fill={colors.surfaceStrong}
              fillOpacity={isDark ? 0.96 : 0.94}
              stroke={isDark ? colors.glassBorder : colors.hairline}
              strokeWidth={1}
            />
          </Svg>
        )}
        {state.routes.slice(0, half).map((route, i) => renderTab(route, i))}
        <View style={styles.addSlot}>
          <View style={styles.addLift}>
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
        </View>
        {state.routes.slice(half).map((route, i) => renderTab(route, i + half))}
      </View>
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
    height: BAR_HEIGHT,
    paddingHorizontal: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  label: { fontSize: 11 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  barShape: { position: 'absolute', left: 0, top: -HUMP_RISE },
  addSlot: { width: BUTTON_SIZE + HUMP_GAP * 2 + HUMP_SHOULDER, alignItems: 'center' },
  // Centre the button on the bar's top edge (+ offset), inside the notch.
  addLift: { transform: [{ translateY: -(BAR_HEIGHT / 2 - BUTTON_TOP_OFFSET) }] },
  addButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** Height of the bar itself (excluding the dome and bottom padding). */
export const TAB_BAR_HEIGHT = BAR_HEIGHT;
/** Bottom padding under the bar for a given safe-area inset. */
export const tabBarBottomPadding = (insetBottom: number) => Math.max(insetBottom, 12);

/** Space screens should leave at the bottom so content clears the floating bar. */
export const TAB_BAR_CLEARANCE = 110;
