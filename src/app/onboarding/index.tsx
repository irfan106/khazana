import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { FloatingCard, ONBOARDING_THEMES, ProgressSegments } from '@/components/onboarding';
import { Button, fadeIn, Screen, SCREEN_GUTTER, Text, useTheme } from '@/design-system';

const SLIDES = [
  {
    pill: 'Cards',
    title: 'Your Cards,\nYour Control',
    body: 'Every credit and debit card in one calm, private wallet.',
    tagline: 'Spend smarter every day',
  },
  {
    pill: 'Documents',
    title: 'Papers, Always\nWith You',
    body: 'Aadhaar, PAN, passport and more — encrypted and ready when you need them.',
    tagline: 'No more hunting for photocopies',
  },
  {
    pill: 'Reminders',
    title: 'Never Miss\na Due Date',
    body: 'Gentle nudges before bills are due and documents expire.',
    tagline: 'Stay a step ahead',
  },
  {
    pill: 'Private',
    title: 'Your Vaultlet,\nOnly Yours',
    body: 'Everything stays on this phone, locked with your PIN. No accounts. No cloud.',
    tagline: 'Private by design',
  },
] as const;

export default function OnboardingIntro() {
  const { width } = useWindowDimensions();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const position = useSharedValue(0);
  const [page, setPage] = useState(0);
  const isLast = page === SLIDES.length - 1;

  const onScroll = useAnimatedScrollHandler((event) => {
    position.set(event.contentOffset.x / width);
  });

  const goTo = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  };

  return (
    <Screen padded={false}>
      <View style={styles.gutter}>
        <ProgressSegments count={SLIDES.length} position={position} current={page} />
      </View>

      <View style={styles.body}>
        {/* Hero sits behind the pager so swipes anywhere on the slide still page. */}
        <View pointerEvents="none" style={styles.hero}>
          <FloatingCard width={width} position={position} themes={ONBOARDING_THEMES} />
        </View>

        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(event) =>
            setPage(Math.round(event.nativeEvent.contentOffset.x / width))
          }
        >
          {SLIDES.map((slide, index) => (
            <Slide key={slide.pill} slide={slide} index={index} position={position} width={width} />
          ))}
        </Animated.ScrollView>
      </View>

      <Animated.View entering={fadeIn(0, { delay: 250 })} style={[styles.actions, styles.gutter]}>
        <Button
          label="Skip"
          variant="glass"
          style={styles.flex}
          onPress={() => router.push('/onboarding/create-pin')}
        />
        <Button
          label={isLast ? 'Get Started' : 'Next'}
          style={styles.flex}
          onPress={() => (isLast ? router.push('/onboarding/create-pin') : goTo(page + 1))}
        />
      </Animated.View>
    </Screen>
  );
}

function Slide({
  slide,
  index,
  position,
  width,
}: {
  slide: (typeof SLIDES)[number];
  index: number;
  position: SharedValue<number>;
  width: number;
}) {
  const { colors, radius } = useTheme();

  // Text drifts slightly slower than the page for a parallax feel.
  const textStyle = useAnimatedStyle(() => {
    const offset = position.get() - index;
    return {
      opacity: interpolate(Math.abs(offset), [0, 0.7], [1, 0], 'clamp'),
      transform: [{ translateX: offset * width * 0.25 }],
    };
  });

  return (
    <View style={[styles.slide, { width }]}>
      <Animated.View style={[styles.textBlock, textStyle]}>
        <Text variant="display" align="center">
          {slide.title}
        </Text>
        <Text color="inkMuted" align="center" style={styles.bodyText}>
          {slide.body}
        </Text>
        <View style={styles.taglineBlock}>
          <View
            style={[
              styles.pill,
              {
                backgroundColor: colors.surfaceStrong,
                borderColor: colors.hairline,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text variant="caption">{slide.pill}</Text>
          </View>
          <Text variant="headline" align="center" style={styles.tagline}>
            {slide.tagline}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: SCREEN_GUTTER, paddingTop: 12 },
  body: { flex: 1 },
  hero: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  slide: { flex: 1, paddingHorizontal: SCREEN_GUTTER },
  textBlock: { alignItems: 'center', paddingTop: 36 },
  bodyText: { marginTop: 14, maxWidth: 320 },
  taglineBlock: { alignItems: 'center', gap: 10, marginTop: 36 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  tagline: { fontFamily: 'Manrope_400Regular' },
  actions: { flexDirection: 'row', gap: 12, paddingBottom: 8 },
  flex: { flex: 1 },
});
