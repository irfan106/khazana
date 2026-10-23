import { type ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  ScrollView,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '../theme';
import { easing, spring } from '../tokens';
import { Deferred } from './Deferred';
import { Text } from './Text';

const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

export interface SheetProps {
  visible: boolean;
  /** Called on backdrop tap, drag-dismiss or Android back. Parent sets `visible=false`. */
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Max height as a fraction of the window. */
  maxHeightRatio?: number;
  /**
   * Heavy content: the sheet rises at once with a placeholder of this height and the
   * content mounts right after, so opening never waits on a big render.
   */
  deferContentHeight?: number;
  /**
   * Tall content: body scrolls and drag-to-dismiss moves to the handle/title area
   * so the two gestures never compete.
   */
  scrollable?: boolean;
}

const DISMISS_DISTANCE_RATIO = 0.3;
const DISMISS_VELOCITY = 900;

/** Bottom sheet: springs up over a dimmed backdrop, drag down to dismiss. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  maxHeightRatio = 0.9,
  scrollable = false,
  deferContentHeight,
}: SheetProps) {
  const { colors, radius, shadows, haptics } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [mounted, setMounted] = useState(visible);
  const [sheetHeight, setSheetHeight] = useState(0);
  const translateY = useSharedValue(windowHeight);

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted || sheetHeight === 0) return;
    if (visible) {
      // Smooth ease-out, no overshoot (matches the app-wide entrance motion).
      translateY.set(withTiming(0, { duration: 380, easing: EASE_OUT }));
    } else {
      translateY.set(
        withTiming(sheetHeight + 40, { duration: 220, easing: easing.exit }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, mounted, sheetHeight, translateY]);

  const pan = Gesture.Pan()
    .activeOffsetY([-12, 12])
    .onUpdate((event) => {
      // Rubber-band when pulled above rest.
      translateY.set(event.translationY < 0 ? event.translationY * 0.15 : event.translationY);
    })
    .onEnd((event) => {
      const shouldClose =
        event.translationY > sheetHeight * DISMISS_DISTANCE_RATIO ||
        event.velocityY > DISMISS_VELOCITY;
      if (shouldClose) {
        scheduleOnRN(onClose);
      } else {
        translateY.set(withSpring(0, { ...spring.gentle, velocity: event.velocityY }));
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity:
      sheetHeight === 0 ? 0 : interpolate(translateY.get(), [0, sheetHeight], [1, 0], 'clamp'),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  if (!mounted) return null;

  const body =
    deferContentHeight != null ? (
      <Deferred
        fallback={
          <View style={[styles.placeholder, { height: deferContentHeight }]}>
            <ActivityIndicator color={colors.inkMuted} />
          </View>
        }
      >
        {children}
      </Deferred>
    ) : (
      children
    );

  const header = (
    <View style={styles.header}>
      <View style={styles.handleArea}>
        <View style={[styles.handle, { backgroundColor: colors.hairline }]} />
      </View>
      {title != null && (
        <Text variant="headline" align="center" style={styles.title}>
          {title}
        </Text>
      )}
    </View>
  );

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={() => haptics.impact('light')}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }, backdropStyle]}
        >
          <Pressable accessibilityLabel="Close" style={styles.fill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            {
              maxHeight: windowHeight * maxHeightRatio,
              paddingBottom: scrollable ? 0 : insets.bottom + 16,
              backgroundColor: colors.surfaceStrong,
              borderTopLeftRadius: radius.sheet,
              borderTopRightRadius: radius.sheet,
            },
            shadows.floating,
            sheetStyle,
          ]}
        >
          {scrollable ? (
            <>
              <GestureDetector gesture={pan}>{header}</GestureDetector>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {body}
              </ScrollView>
            </>
          ) : (
            <GestureDetector gesture={pan}>
              <View>
                {header}
                <View style={styles.content}>{body}</View>
              </View>
            </GestureDetector>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  header: { paddingBottom: 2 },
  handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  scroll: { flexGrow: 0 },
  handle: { width: 40, height: 5, borderRadius: 3 },
  title: { marginTop: 6, marginBottom: 4 },
  content: { paddingHorizontal: 20, paddingTop: 12 },
});
