import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BenefitIcon, CardFace, RatePill, themeOf, toFaceData } from '@/components/cards';
import { EmptyState } from '@/components/common';
import {
  Chip,
  Divider,
  GlassSurface,
  IconButton,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useTheme,
} from '@/design-system';
import { useBenefits } from '@/hooks/useBenefits';
import { useCards } from '@/hooks/useCards';
import type { BenefitCategory } from '@/interfaces';
import { BENEFIT_CATEGORY_LABELS, bestCardsFor, categoriesWithBenefits } from '@/utils/benefits';

/** "Which card should I use?": pick a category, see your cards ranked by what they give back. */
export default function BestCardScreen() {
  const params = useLocalSearchParams<{ category?: BenefitCategory }>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { data: cards = [] } = useCards();
  const { data: benefits = [] } = useBenefits();
  const categories = categoriesWithBenefits(cards, benefits);
  const [picked, setPicked] = useState<BenefitCategory | undefined>(params.category);
  const category = picked && categories.includes(picked) ? picked : categories[0];
  const picks = category ? bestCardsFor(category, cards, benefits) : [];

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline" style={styles.headerTitle}>
          Which card?
        </Text>
        <View style={styles.spacer} />
      </View>

      {categories.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={Trophy}
            title="Add your card benefits"
            body="Open a card's details and add what it gives you — cashback, points, lounge visits. Vaultlet then picks the best card for each kind of spend."
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            style={styles.bleed}
          >
            {categories.map((value) => (
              <Chip
                key={value}
                label={BENEFIT_CATEGORY_LABELS[value]}
                selected={category === value}
                onPress={() => setPicked(value)}
              />
            ))}
          </ScrollView>

          {picks[0] && (
            <Animated.View key={`best-${category}`} entering={riseIn(0)}>
              <GlassSurface elevation="lifted" style={styles.best}>
                <View style={styles.bestHead}>
                  <Trophy size={16} color={colors.warning} strokeWidth={2} />
                  <Text variant="overline" color="inkMuted" uppercase>
                    Best for {BENEFIT_CATEGORY_LABELS[category!].toLowerCase()}
                  </Text>
                </View>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${picks[0].card.nickname || picks[0].card.issuer}`}
                  onPress={() =>
                    router.navigate({ pathname: '/cards', params: { focus: picks[0]!.card.id } })
                  }
                  style={styles.bestBody}
                >
                  <CardFace
                    data={toFaceData(picks[0].card)}
                    theme={themeOf(picks[0].card)}
                    width={120}
                  />
                  <View style={styles.flex}>
                    <Text variant="headline" numberOfLines={1}>
                      {picks[0].card.nickname || picks[0].card.issuer}
                    </Text>
                    <Text color="inkMuted" numberOfLines={2}>
                      {picks[0].benefit.description}
                      {picks[0].benefit.merchant ? ` · ${picks[0].benefit.merchant}` : ''}
                    </Text>
                  </View>
                  <RatePill rate={picks[0].benefit.rewardRate} />
                </PressableScale>
              </GlassSurface>
            </Animated.View>
          )}

          {picks.length > 1 && (
            <Animated.View key={`rest-${category}`} entering={riseIn(1)} style={styles.section}>
              <Text variant="overline" color="inkMuted" uppercase>
                Also good
              </Text>
              <GlassSurface style={styles.panel}>
                {picks.slice(1).map(({ card, benefit }, index) => (
                  <View key={benefit.id}>
                    {index > 0 && <Divider inset={56} />}
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`${card.nickname || card.issuer}, ${benefit.description}`}
                      onPress={() =>
                        router.navigate({ pathname: '/cards', params: { focus: card.id } })
                      }
                      style={styles.row}
                    >
                      <BenefitIcon category={benefit.category} size={40} />
                      <View style={styles.flex}>
                        <Text numberOfLines={1}>{card.nickname || card.issuer}</Text>
                        <Text variant="caption" color="inkMuted" numberOfLines={2}>
                          {benefit.description}
                          {benefit.merchant ? ` · ${benefit.merchant}` : ''}
                        </Text>
                      </View>
                      <RatePill rate={benefit.rewardRate} />
                    </PressableScale>
                  </View>
                ))}
              </GlassSurface>
            </Animated.View>
          )}

          <Text variant="caption" color="inkSubtle" style={styles.note}>
            Ranked by the value-back % you entered. Frozen cards are left out.
          </Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  headerTitle: { flex: 1, textAlign: 'center' },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 18, paddingTop: 8 },
  bleed: { marginHorizontal: -SCREEN_GUTTER },
  chips: { gap: 8, paddingHorizontal: SCREEN_GUTTER },
  best: { padding: 18, gap: 14 },
  bestHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bestBody: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1, gap: 2 },
  section: { gap: 10 },
  panel: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  note: { paddingHorizontal: 4 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: SCREEN_GUTTER },
});
