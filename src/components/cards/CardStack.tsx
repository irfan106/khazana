import { Copy, Eye, EyeOff, type LucideIcon, Snowflake } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { cardDesignById } from '@/constants/cardDesigns';
import {
  type CardTheme,
  cardThemes,
  type CardThemeId,
  DEFAULT_CARD_THEME,
  easing,
  PressableScale,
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
  /** Move the stack to a card from outside (new card, reminder link). Bump `key` to repeat. */
  jumpRequest?: { id: string; key: number } | null;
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
/**
 * Only cards near the focus are mounted (the rest are fully faded out anyway), so a
 * wallet with dozens of cards mounts and re-renders as cheaply as one with ten.
 */
const MOUNT_BEFORE = 5;
const MOUNT_AFTER = 7;
/**
 * Flicks carry momentum like a scrolling list: the stack coasts `speed × MOMENTUM_TIME`
 * cards and eases to rest on a card — a gentle flick moves one, a hard one 20+.
 */
const MOMENTUM_TIME = 0.6;
/** Coast duration; with a quadratic ease-out this matches the finger's speed at release. */
const MOMENTUM_DURATION = MOMENTUM_TIME * 2000;
/** Below this many cards of momentum, a flick is a single step. */
const MOMENTUM_MIN = 1.5;
/** Releases slower than this (cards/s) just settle on the nearest card. */
const FLICK_SPEED = 2;
/**
 * Cards no longer near the front stay mounted until the stack has been still this long,
 * so unmounting never coincides with landing or with the next swipe.
 */
const IDLE_TRIM_MS = 2000;
/**
 * While coasting, cards are mounted in small batches this far ahead of the glide
 * (on top of the usual margin) instead of all at once at release.
 */
const COAST_BATCH = 4;
const COAST_LOOKAHEAD = 6;
/** Moves longer than this many cards (that aren't momentum) cut instead of gliding. */
const FAR_MOVE = 30;
/** One step (tap, light flick, settle): the whole choreography fits in this time. */
const MOVE_MS = 400;
/**
 * Multi-card steps: cards making way finish in the first MAKE_WAY share of the move;
 * the arriving card starts ARRIVE_AT into it, so the way is clear when it comes.
 */
const MAKE_WAY = 0.7;
const ARRIVE_AT = 0.18;
const glide = Easing.bezierFn(0.2, 0.8, 0.2, 1);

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

/**
 * Where card `index` sits when the stack is at position `at`. Shared by rendering and
 * tap hit-testing so both always agree.
 *
 * There is no animated stacking: cards are drawn in list order, so a later card always
 * covers an earlier one. That is exactly the deck's layering — each waiting strip over
 * the one before it, nearer pile cards on top, a card coming forward rising over the
 * cards it passes, a card going back slipping behind the deck — and it never changes,
 * so nothing can pop over anything mid-motion.
 */
function poseFor(index: number, at: number, m: Metrics): { y: number; opacity: number } {
  'worklet';
  const d = index - at;
  if (d >= 1) {
    const k = d - 1;
    return {
      y: m.bottom + Math.min(k, 4) * m.bottomStep,
      opacity: k > 3.6 ? Math.max(0, 4.6 - k) : 1,
    };
  }
  if (d >= 0) return { y: m.center + (m.bottom - m.center) * d, opacity: 1 };
  if (d > -1) {
    const t = -d;
    return { y: m.center + (m.top - m.center) * t - Math.sin(t * Math.PI) * 8, opacity: 1 };
  }
  const k = -d - 1;
  return {
    y: m.top - Math.min(k, 2.6) * m.topStep,
    opacity: k > 2.6 ? Math.max(0, 3.6 - k) : 1,
  };
}

/** Darkening for a card d positions from the focus. */
function dimFor(d: number): number {
  'worklet';
  return d < 0
    ? Math.min(0.1 + Math.max(-d - 1, 0) * 0.12, 0.45) * Math.min(-d, 1)
    : // Waiting cards recede slightly, more the further back they are.
      Math.min(d, 1) * 0.14 + Math.max(d - 1, 0) * 0.06;
}

export function toFaceData(card: CardSummary): CardFaceData {
  return {
    issuer: card.nickname || card.issuer,
    network: card.network,
    kind: card.kind,
    last4: card.last4,
    holderName: card.holderName,
    expiry: formatExpiry({ month: card.expMonth, year: card.expYear }),
    frozen: card.isFrozen,
  };
}

/** Built-in theme, else a design from the card-design catalog, else the default. */
export function themeOf(card: Pick<CardSummary, 'themeId'>): CardTheme {
  return (
    cardThemes[card.themeId as CardThemeId] ??
    cardDesignById(card.themeId) ??
    cardThemes[DEFAULT_CARD_THEME]
  );
}

export function CardStack({
  cards,
  width,
  height,
  bottomInset,
  focusedId,
  onFocusChange,
  jumpRequest,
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

  /**
   * Motion model — three numbers drive every card, so they can never disagree:
   *  - `to`: where the stack is (live while dragging or coasting, fractional then);
   *  - `from` + `t`: during a step, cards blend from their places at `from` (t = 0)
   *    to their places at `to` (t = 1). Each card's pose is a pure function of these,
   *    computed fresh every frame; no card keeps animation state of its own.
   */
  const from = useSharedValue(focusedIndex);
  const to = useSharedValue(focusedIndex);
  const t = useSharedValue(1);
  /** The card a step brings forward, and how many cards the step spans. */
  const arriving = useSharedValue(-1);
  const span = useSharedValue(0);
  /** `to` is being driven by the finger or by momentum. */
  const dragging = useSharedValue(false);
  const coasting = useSharedValue(false);
  const coastDirection = useSharedValue(0);
  const dragBase = useSharedValue(focusedIndex);
  const dragOffset = useSharedValue(0);
  const dragFrom = useSharedValue(focusedIndex);
  /** True from a tap until its step lands — further taps are ignored meanwhile. */
  const tapLocked = useSharedValue(false);
  /** Horizontal offset of the focused card: −TRAY_WIDTH (tray open) … 0 … + (pull for details). */
  const shiftX = useSharedValue(0);
  const shiftStart = useSharedValue(0);
  const tilt = useTilt();

  /**
   * Cards from `from` to `to` (plus margins) are mounted. It widens up front to cover a
   * long move's whole path, and narrows again once the stack has landed. React work
   * (this, and the header) only happens at the start and end of a move, never midway.
   */
  const [range, setRange] = useState({ from: focusedIndex, to: focusedIndex });

  /** Mounts a path ahead of time; moves within the margins cause no React work at all. */
  const ensureMounted = (a: number, b: number) => {
    setRange((current) =>
      a >= current.from - MOUNT_BEFORE + 1 && b <= current.to + MOUNT_AFTER - 2
        ? current
        : { from: Math.min(current.from, a), to: Math.max(current.to, b) },
    );
  };

  /** Trims the mounted cards back to the front's neighbourhood once nothing is moving. */
  const trimTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleTrim = () => {
    if (trimTimer.current) clearTimeout(trimTimer.current);
    trimTimer.current = setTimeout(function trim() {
      if (dragging.get() || coasting.get() || t.get() < 1) {
        trimTimer.current = setTimeout(trim, IDLE_TRIM_MS);
        return;
      }
      trimTimer.current = null;
      const index = Math.round(to.get());
      setRange((current) =>
        current.from === index && current.to === index ? current : { from: index, to: index },
      );
    }, IDLE_TRIM_MS);
  };
  useEffect(
    () => () => {
      if (trimTimer.current) clearTimeout(trimTimer.current);
    },
    [],
  );

  const settled = (index: number) => {
    const card = cards[index];
    if (card && card.id !== focusedId) onFocusChange(card.id);
    scheduleTrim();
  };

  const tick = () => haptics.selection();
  const clampIndex = (index: number) => {
    'worklet';
    return Math.min(maxIndex, Math.max(0, index));
  };

  /** Lands the stack on `index` once nothing is driving it any more. */
  const land = (index: number) => {
    'worklet';
    tapLocked.set(false);
    scheduleOnRN(settled, index);
  };

  /** A step: blend every card from where it is now to its place with `index` in front. */
  const stepTo = (index: number) => {
    'worklet';
    const start = to.get();
    if (Math.round(start) !== index) scheduleOnRN(tick);
    const distance = Math.abs(index - start);
    if (distance > FAR_MOVE) {
      // Far jumps (reminder link, new card) cut to the destination.
      cancelAnimation(t);
      from.set(index);
      to.set(index);
      t.set(1);
      arriving.set(-1);
      land(index);
      return;
    }
    scheduleOnRN(
      ensureMounted,
      Math.min(Math.floor(start), index),
      Math.max(Math.ceil(start), index),
    );
    dragging.set(false);
    coasting.set(false);
    from.set(start);
    to.set(index);
    arriving.set(index);
    span.set(distance);
    t.set(0);
    t.set(
      withTiming(1, { duration: MOVE_MS, easing: Easing.linear }, (finished) => {
        if (finished && !dragging.get() && !coasting.get()) land(index);
      }),
    );
  };

  // Outside requests (a new card, a reminder link).
  const jumpKey = jumpRequest?.key;
  const jumpId = jumpRequest?.id;
  useEffect(() => {
    if (jumpKey == null) return;
    const index = cards.findIndex((card) => card.id === jumpId);
    if (index >= 0) stepTo(index);
    // Only a new request moves the stack; later card changes don't replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpKey]);

  // Cards removed or reordered: keep the focused card in front.
  const knownCards = useRef(cards);
  useEffect(() => {
    if (knownCards.current === cards) return;
    knownCards.current = cards;
    const index = Math.min(focusedIndex, maxIndex);
    if (!dragging.get() && !coasting.get() && to.get() !== index) stepTo(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  // While coasting, keep mounting a little ahead of the glide, a few cards at a time.
  useAnimatedReaction(
    () => (coasting.get() ? Math.floor(to.get() / COAST_BATCH) : null),
    (batch, previous) => {
      if (batch === null || batch === previous) return;
      const at = Math.round(to.get());
      const ahead = clampIndex(at + coastDirection.get() * COAST_LOOKAHEAD);
      scheduleOnRN(ensureMounted, Math.min(at, ahead), Math.max(at, ahead));
    },
  );

  const closeTray = () => {
    shiftX.set(withTiming(0, { duration: 220, easing: easing.standard }));
  };

  const openDetails = () => {
    if (focused) onOpenDetails(focused);
  };

  const release = (velocityY: number) => {
    'worklet';
    if (!dragging.get()) return;
    dragging.set(false);
    const at = to.get();
    // Cards per second, positive toward the back of the stack.
    const velocity = -velocityY / dragDistance;
    const coast = velocity * MOMENTUM_TIME;
    if (Math.abs(velocity) >= FLICK_SPEED && Math.abs(coast) >= MOMENTUM_MIN) {
      // Momentum: coast through the cards like a list, easing out onto a card.
      const end = clampIndex(Math.round(at + coast));
      // Only the first stretch is mounted now; the rest follows in batches (see below).
      coastDirection.set(Math.sign(end - at));
      const ahead = clampIndex(Math.round(at) + coastDirection.get() * COAST_LOOKAHEAD);
      scheduleOnRN(ensureMounted, Math.min(Math.floor(at), ahead), Math.max(Math.ceil(at), ahead));
      coasting.set(true);
      to.set(
        withTiming(
          end,
          { duration: MOMENTUM_DURATION, easing: Easing.out(Easing.quad) },
          (finished) => {
            if (!finished) return;
            coasting.set(false);
            scheduleOnRN(tick);
            if (t.get() >= 1) land(end);
          },
        ),
      );
      return;
    }
    if (Math.abs(velocity) >= FLICK_SPEED) {
      // A light flick: one card in its direction (or as far as it was dragged).
      const dragged = Math.round(Math.abs(at - dragFrom.get()));
      stepTo(clampIndex(dragFrom.get() + Math.sign(velocity) * Math.max(1, dragged)));
      return;
    }
    stepTo(clampIndex(Math.round(at)));
  };

  const vertical = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .failOffsetX([-14, 14])
    .onStart((event) => {
      // Take over from wherever the stack is — mid-coast, mid-step or at rest. A step
      // in progress keeps blending toward the finger, so nothing jumps.
      cancelAnimation(to);
      coasting.set(false);
      dragBase.set(to.get());
      dragFrom.set(Math.round(to.get()));
      dragOffset.set(event.translationY);
      dragging.set(true);
      shiftX.set(withTiming(0, { duration: 160 }));
    })
    .onUpdate((event) => {
      let next = dragBase.get() - (event.translationY - dragOffset.get()) / dragDistance;
      if (next < 0) next *= 0.3;
      if (next > maxIndex) next = maxIndex + (next - maxIndex) * 0.3;
      to.set(next);
    })
    // Runs for every activated pan, completed or cancelled.
    .onEnd((event) => release(event.velocityY));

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

  // Cards overlap and their stacking order is animated, which native touch targeting
  // doesn't follow — so taps are resolved here, from the same poses that draw the cards.
  const tap = Gesture.Tap()
    .maxDistance(10)
    .onEnd((event, success) => {
      if (!success || tapLocked.get()) return;
      if (coasting.get()) {
        // A tap while coasting stops the stack on the nearest card.
        cancelAnimation(to);
        coasting.set(false);
        stepTo(clampIndex(Math.round(to.get())));
        return;
      }
      if (t.get() < 1) return;
      if (shiftX.get() < 0) {
        // Tray open: its buttons handle their own presses; anywhere else closes it.
        const onTray =
          event.x > width - TRAY_WIDTH &&
          event.y > metrics.center &&
          event.y < metrics.center + metrics.cardHeight;
        if (!onTray) shiftX.set(withTiming(0, { duration: 220, easing: easing.standard }));
        return;
      }
      const at = Math.round(to.get());
      // Later cards are drawn over earlier ones, so the last match is the one on top.
      let hit = -1;
      for (
        let index = Math.max(0, at - MOUNT_BEFORE);
        index <= Math.min(maxIndex, at + MOUNT_AFTER);
        index++
      ) {
        const pose = poseFor(index, at, metrics);
        if (pose.opacity > 0.1 && event.y >= pose.y && event.y <= pose.y + metrics.cardHeight) {
          hit = index;
        }
      }
      if (hit < 0) return;
      if (hit === at) {
        scheduleOnRN(revealAt, hit);
        return;
      }
      tapLocked.set(true);
      stepTo(hit);
    });

  const gesture = Gesture.Race(vertical, horizontal, tap);

  const selectCard = (index: number) => stepTo(index);

  function revealAt(index: number) {
    const card = cards[index];
    if (card) onToggleReveal(card);
  }

  function revealFocused() {
    if (focused) onToggleReveal(focused);
  }

  const firstMounted = Math.max(0, range.from - MOUNT_BEFORE);
  const mounted = cards.slice(firstMounted, range.to + MOUNT_AFTER + 1);

  const runAction = (action: (card: CardSummary) => void) => {
    if (!focused) return;
    closeTray();
    action(focused);
  };

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.viewport, { height }]}>
        {mounted.map((card, offset) => {
          const index = firstMounted + offset;
          const isFront = card.id === focused?.id;
          return (
            <Fragment key={card.id}>
              {isFront && (
                // Drawn right under the front card: above the pile, revealed when it slides.
                <ActionTray
                  top={metrics.center}
                  height={metrics.cardHeight}
                  shiftX={shiftX}
                  revealed={revealed?.id === card.id}
                  frozen={card.isFrozen}
                  onReveal={() => runAction(onToggleReveal)}
                  onCopy={() => runAction(onCopy)}
                  onFreeze={() => runAction(onToggleFreeze)}
                />
              )}
              <StackedCard
                card={card}
                index={index}
                from={from}
                to={to}
                t={t}
                arriving={arriving}
                span={span}
                shiftX={card.id === focused?.id ? shiftX : undefined}
                metrics={metrics}
                width={width}
                focused={card.id === focused?.id}
                tilt={card.id === focused?.id ? tilt : undefined}
                revealed={card.id === focused?.id && revealed?.id === card.id ? revealed : null}
                onSelect={selectCard}
                onActivateFocused={isFront ? revealFocused : undefined}
              />
            </Fragment>
          );
        })}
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

/**
 * A card's pose at this instant — a pure function of the stack's motion values, so every
 * card always agrees with every other and with the hit-test.
 */
function cardPose(
  index: number,
  from: number,
  to: number,
  t: number,
  arriving: number,
  span: number,
  m: Metrics,
): { y: number; opacity: number; dim: number } {
  'worklet';
  const end = poseFor(index, to, m);
  if (t >= 1) return { ...end, dim: dimFor(index - to) };
  const start = poseFor(index, from, m);
  // Multi-card steps: cards make way first, then the arriving card comes forward.
  let local = t;
  if (span > 1.5) {
    local = index === arriving ? (t - ARRIVE_AT) / (1 - ARRIVE_AT) : t / MAKE_WAY;
  }
  const k = glide(Math.min(1, Math.max(0, local)));
  return {
    y: start.y + (end.y - start.y) * k,
    opacity: start.opacity + (end.opacity - start.opacity) * k,
    dim: dimFor(index - from) + (dimFor(index - to) - dimFor(index - from)) * k,
  };
}

const StackedCard = memo(function StackedCard({
  card,
  index,
  from,
  to,
  t,
  arriving,
  span,
  shiftX,
  metrics,
  width,
  focused,
  tilt,
  revealed,
  onSelect,
  onActivateFocused,
}: {
  card: CardSummary;
  index: number;
  from: SharedValue<number>;
  to: SharedValue<number>;
  t: SharedValue<number>;
  arriving: SharedValue<number>;
  span: SharedValue<number>;
  shiftX?: SharedValue<number>;
  metrics: Metrics;
  width: number;
  focused: boolean;
  tilt?: Tilt;
  revealed: RevealedCard | null;
  /** Stable across renders so waiting cards skip re-rendering when focus moves. */
  onSelect: (index: number) => void;
  onActivateFocused?: () => void;
}) {
  const { shadows } = useTheme();
  const radius = 24 * (width / 340);

  const poseStyle = useAnimatedStyle(() => {
    const pose = cardPose(
      index,
      from.get(),
      to.get(),
      t.get(),
      arriving.get(),
      span.get(),
      metrics,
    );
    const x = shiftX ? shiftX.get() : 0;
    return {
      opacity: pose.opacity,
      transform: [{ translateY: pose.y }, { translateX: x }, { rotate: `${x * 0.012}deg` }],
    };
  });

  const dimStyle = useAnimatedStyle(() => ({
    opacity: cardPose(index, from.get(), to.get(), t.get(), arriving.get(), span.get(), metrics)
      .dim,
  }));

  return (
    <Animated.View style={[styles.card, poseStyle]}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => (onActivateFocused ? onActivateFocused() : onSelect(index))}
        accessibilityLabel={`${card.nickname || card.issuer}, ending ${card.last4}`}
        accessibilityHint={
          !focused
            ? 'Brings this card to the front'
            : revealed
              ? 'Hides the card number'
              : 'Shows the card number. Swipe left for actions, right for details.'
        }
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
      </View>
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
