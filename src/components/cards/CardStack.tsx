import { Copy, Eye, EyeOff, type LucideIcon, Snowflake } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  cardThemes,
  type CardThemeId,
  DEFAULT_CARD_THEME,
  easing,
  PressableScale,
  spring,
  Text,
  useTheme,
} from '@/design-system';
import { type Tilt, useTilt } from '@/hooks/useTilt';
import type { CardSummary } from '@/interfaces';
import { formatExpiry } from '@/utils/expiry';

import { CARD_ASPECT_RATIO, CardFace, type CardFaceData } from './CardFace';

/**
 * Vertical card stack (approved v2 motion) that fills its container:
 *  - focused card near the top, previous cards pile above it at full size
 *  - waiting cards fan out below, down behind the tab bar like a wallet pocket
 *  - swipe the focused card left → action tray behind it; swipe right → details
 *  - tap the focused card → reveal (handled by parent)
 */

export interface RevealedCard {
  id: string;
  pan: string;
  cvv: string | null;
}

export interface CardStackActions {
  onToggleReveal: (card: CardSummary) => void;
  onCopy: (card: CardSummary) => void;
  onToggleFreeze: (card: CardSummary) => void;
  onOpenDetails: (card: CardSummary) => void;
}

interface CardStackProps extends CardStackActions {
  cards: CardSummary[];
  width: number;
  /** Height available to the stack (it may extend under the tab bar). */
  height: number;
  /** Space at the bottom covered by the floating tab bar. */
  bottomInset: number;
  focusedId: string | null;
  onFocusChange: (id: string) => void;
  revealed: RevealedCard | null;
}

/** Gap between the end of the fade and the tab bar's top edge. */
const POCKET_GAP = 16;
/** Length of the fade itself. */
const POCKET_FADE = 48;
/** How much of the last waiting card shows above the fade (bank + network row). */
const STRIP_REVEAL = 64;
const TRAY_WIDTH = 168;
const TRAY_OPEN_THRESHOLD = 60;
const DETAILS_PULL = 32;

interface Metrics {
  cardHeight: number;
  top: number;
  topStep: number;
  center: number;
  bottom: number;
  bottomStep: number;
  /** Where the pocket fade begins. */
  pocketTop: number;
}

function computeMetrics(
  width: number,
  height: number,
  bottomInset: number,
  count: number,
): Metrics {
  const cardHeight = width / CARD_ASPECT_RATIO;
  const topStep = 10;
  const top = topStep * 3;
  const center = top + 50;
  // Waiting cards show a consistent strip (bank + network); the rest sits in the pocket.
  const bottomStep = 58;
  // The fade is fully visible: it completes POCKET_GAP above the tab bar's top edge…
  const pocketTop = height - bottomInset - POCKET_GAP - POCKET_FADE;
  // …and the waiting strips are anchored to it, leaving room under the focused card.
  const visibleStrips = Math.min(Math.max(count - 1, 1), 3);
  const anchored = pocketTop - (visibleStrips - 1) * bottomStep - STRIP_REVEAL;
  const bottom = Math.max(center + cardHeight + 16, anchored);
  return { cardHeight, top, topStep, center, bottom, bottomStep, pocketTop };
}

export function toFaceData(card: CardSummary): CardFaceData {
  return {
    issuer: card.nickname || card.issuer,
    network: card.network,
    last4: card.last4,
    holderName: card.holderName,
    expiry: formatExpiry({ month: card.expMonth, year: card.expYear }),
    frozen: card.isFrozen,
  };
}

export function themeOf(card: Pick<CardSummary, 'themeId'>) {
  return cardThemes[card.themeId as CardThemeId] ?? cardThemes[DEFAULT_CARD_THEME];
}

export function CardStack({
  cards,
  width,
  height,
  bottomInset,
  focusedId,
  onFocusChange,
  revealed,
  onToggleReveal,
  onCopy,
  onToggleFreeze,
  onOpenDetails,
}: CardStackProps) {
  const { haptics, colors } = useTheme();
  const metrics = useMemo(
    () => computeMetrics(width, height, bottomInset, cards.length),
    [width, height, bottomInset, cards.length],
  );
  const dragDistance = metrics.bottom - metrics.center;
  const maxIndex = Math.max(cards.length - 1, 0);

  const focusedIndex = Math.max(
    0,
    cards.findIndex((card) => card.id === focusedId),
  );
  const focused = cards[focusedIndex] ?? null;

  const progress = useSharedValue(focusedIndex);
  const dragStart = useSharedValue(0);
  /** Horizontal offset of the focused card: −TRAY_WIDTH (tray open) … 0 … + (pull for details). */
  const shiftX = useSharedValue(0);
  const shiftStart = useSharedValue(0);
  const tilt = useTilt();

  useEffect(() => {
    if (Math.round(progress.get()) !== focusedIndex) {
      progress.set(withSpring(focusedIndex, spring.stack));
    }
  }, [focusedIndex, progress]);

  useEffect(() => {
    if (progress.get() > maxIndex) progress.set(withSpring(maxIndex, spring.stack));
  }, [maxIndex, progress]);

  const closeTray = () => {
    shiftX.set(withTiming(0, { duration: 220, easing: easing.standard }));
  };

  const reportFocus = (index: number) => {
    const card = cards[index];
    if (card && card.id !== focusedId) {
      haptics.selection();
      onFocusChange(card.id);
    }
  };

  const openDetails = () => {
    if (focused) onOpenDetails(focused);
  };

  useAnimatedReaction(
    () => Math.round(progress.get()),
    (index, previous) => {
      if (previous !== null && index !== previous) scheduleOnRN(reportFocus, index);
    },
  );

  const vertical = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .failOffsetX([-14, 14])
    .onBegin(() => {
      dragStart.set(progress.get());
    })
    .onStart(() => {
      shiftX.set(withTiming(0, { duration: 160 }));
    })
    .onUpdate((event) => {
      let next = dragStart.get() - event.translationY / dragDistance;
      if (next < 0) next *= 0.3;
      if (next > maxIndex) next = maxIndex + (next - maxIndex) * 0.3;
      progress.set(next);
    })
    .onEnd((event) => {
      const velocity = -event.velocityY / dragDistance;
      const target = Math.min(maxIndex, Math.max(0, Math.round(progress.get() + velocity * 0.14)));
      progress.set(withSpring(target, { ...spring.stack, velocity }));
    });

  const horizontal = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      shiftStart.set(shiftX.get());
    })
    .onUpdate((event) => {
      // A swipe that starts with the tray open can only close it, never pull for details.
      const startedOpen = shiftStart.get() < 0;
      const raw = Math.min(shiftStart.get() + event.translationX, startedOpen ? 0 : Infinity);
      // Left follows the finger up to the tray then rubber-bands; right resists (pull for details).
      shiftX.set(
        raw < -TRAY_WIDTH ? -TRAY_WIDTH + (raw + TRAY_WIDTH) * 0.25 : raw > 0 ? raw * 0.45 : raw,
      );
    })
    .onEnd((event) => {
      const x = shiftX.get();
      if (shiftStart.get() >= 0 && (x > DETAILS_PULL || (x > 10 && event.velocityX > 700))) {
        scheduleOnRN(openDetails);
        shiftX.set(withTiming(0, { duration: 260, easing: easing.standard }));
        return;
      }
      const open = x < -TRAY_OPEN_THRESHOLD || event.velocityX < -600;
      shiftX.set(withTiming(open ? -TRAY_WIDTH : 0, { duration: 240, easing: easing.standard }));
    });

  const gesture = Gesture.Race(vertical, horizontal);

  const runAction = (action: (card: CardSummary) => void) => {
    if (!focused) return;
    closeTray();
    action(focused);
  };

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.viewport, { height }]}>
        {focused && (
          <ActionTray
            top={metrics.center}
            height={metrics.cardHeight}
            shiftX={shiftX}
            revealed={revealed?.id === focused.id}
            frozen={focused.isFrozen}
            onReveal={() => runAction(onToggleReveal)}
            onCopy={() => runAction(onCopy)}
            onFreeze={() => runAction(onToggleFreeze)}
          />
        )}
        {cards.map((card, index) => (
          <StackedCard
            key={card.id}
            card={card}
            index={index}
            progress={progress}
            shiftX={card.id === focused?.id ? shiftX : undefined}
            metrics={metrics}
            width={width}
            focused={card.id === focused?.id}
            tilt={card.id === focused?.id ? tilt : undefined}
            revealed={card.id === focused?.id && revealed?.id === card.id ? revealed : null}
            onPress={() => {
              if (card.id !== focused?.id) {
                progress.set(withSpring(index, spring.stack));
              } else if (shiftX.get() !== 0) {
                closeTray();
              } else {
                onToggleReveal(card);
              }
            }}
          />
        ))}
        {/* Wallet pocket: waiting cards slip into the background instead of showing whole. */}
        <LinearGradient
          pointerEvents="none"
          colors={[`${colors.canvasDeep}00`, colors.canvasDeep, colors.canvasDeep]}
          locations={[0, Math.min(POCKET_FADE / Math.max(height - metrics.pocketTop, 1), 1), 1]}
          style={[styles.pocket, { top: metrics.pocketTop }]}
        />
      </View>
    </GestureDetector>
  );
}

function ActionTray({
  top,
  height,
  shiftX,
  revealed,
  frozen,
  onReveal,
  onCopy,
  onFreeze,
}: {
  top: number;
  height: number;
  shiftX: SharedValue<number>;
  revealed: boolean;
  frozen: boolean;
  onReveal: () => void;
  onCopy: () => void;
  onFreeze: () => void;
}) {
  const style = useAnimatedStyle(() => {
    const open = interpolate(shiftX.get(), [-TRAY_WIDTH, -20, 0], [1, 0, 0], 'clamp');
    return {
      opacity: open,
      transform: [{ translateX: interpolate(open, [0, 1], [24, 0]) }],
    };
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.tray, { top, height, width: TRAY_WIDTH }, style]}
    >
      <TrayButton
        icon={revealed ? EyeOff : Eye}
        label={revealed ? 'Hide' : 'Show'}
        active={revealed}
        onPress={onReveal}
      />
      <TrayButton icon={Copy} label="Copy" onPress={onCopy} />
      <TrayButton
        icon={Snowflake}
        label={frozen ? 'Unfreeze' : 'Freeze'}
        active={frozen}
        onPress={onFreeze}
      />
    </Animated.View>
  );
}

function TrayButton({
  icon: Icon,
  label,
  active,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors, shadows } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      scaleTo={0.9}
      style={styles.trayItem}
    >
      <View
        style={[
          styles.trayIcon,
          {
            backgroundColor: active ? colors.primary : colors.surfaceStrong,
            borderColor: colors.glassBorder,
          },
          shadows.soft,
        ]}
      >
        <Icon size={20} color={active ? colors.onPrimary : colors.ink} strokeWidth={1.8} />
      </View>
      <Text variant="caption" color="inkMuted" numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

const StackedCard = memo(function StackedCard({
  card,
  index,
  progress,
  shiftX,
  metrics,
  width,
  focused,
  tilt,
  revealed,
  onPress,
}: {
  card: CardSummary;
  index: number;
  progress: SharedValue<number>;
  shiftX?: SharedValue<number>;
  metrics: Metrics;
  width: number;
  focused: boolean;
  tilt?: Tilt;
  revealed: RevealedCard | null;
  onPress: () => void;
}) {
  const { shadows } = useTheme();
  const { top, topStep, center, bottom, bottomStep } = metrics;
  const radius = 24 * (width / 340);

  const poseStyle = useAnimatedStyle(() => {
    const d = index - progress.get();
    let y: number;
    let z: number;
    let opacity = 1;

    if (d >= 1) {
      const k = d - 1;
      y = bottom + Math.min(k, 4) * bottomStep;
      z = 100 + d;
      opacity = k > 3.6 ? Math.max(0, 4.6 - k) : 1;
    } else if (d >= 0) {
      y = center + (bottom - center) * d;
      // Stays behind the next strip only while still in the pile, then comes out in front.
      z = d > 0.85 ? 100 + d : 300 - d;
    } else if (d > -1) {
      const t = -d;
      y = center + (top - center) * t - Math.sin(t * Math.PI) * 8;
      z = 290 - t;
    } else {
      const k = -d - 1;
      y = top - Math.min(k, 2.6) * topStep;
      z = 200 + d;
      opacity = k > 2.6 ? Math.max(0, 3.6 - k) : 1;
    }

    const x = shiftX ? shiftX.get() : 0;
    return {
      zIndex: Math.round(z * 10),
      opacity,
      transform: [{ translateY: y }, { translateX: x }, { rotate: `${x * 0.012}deg` }],
    };
  });

  const dimStyle = useAnimatedStyle(() => {
    const d = index - progress.get();
    return {
      opacity:
        d < 0
          ? Math.min(0.1 + Math.max(-d - 1, 0) * 0.12, 0.45) * Math.min(-d, 1)
          : // Waiting cards recede slightly, more the further back they are.
            Math.min(d, 1) * 0.14 + Math.max(d - 1, 0) * 0.06,
    };
  });

  return (
    <Animated.View style={[styles.card, poseStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${card.nickname || card.issuer}, ending ${card.last4}`}
        accessibilityHint={
          !focused
            ? 'Brings this card to the front'
            : revealed
              ? 'Hides the card number'
              : 'Shows the card number. Swipe left for actions, right for details.'
        }
        onPress={onPress}
        style={[{ borderRadius: radius }, focused && shadows.lifted]}
      >
        <CardFace
          data={{
            ...toFaceData(card),
            fullNumber: revealed?.pan,
            revealedCvv: revealed ? (revealed.cvv ?? '—') : undefined,
          }}
          theme={themeOf(card)}
          width={width}
          tilt={tilt}
        />
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.dim, { borderRadius: radius }, dimStyle]}
        />
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  viewport: { overflow: 'hidden' },
  card: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  dim: { backgroundColor: '#000000' },
  pocket: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 9000 },
  tray: {
    position: 'absolute',
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2950,
  },
  trayItem: { alignItems: 'center', gap: 6, width: 52 },
  trayIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
});
