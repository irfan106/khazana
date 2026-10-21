import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CardFace } from '@/components/cards';
import { ALL_CARD_DESIGNS } from '@/constants/cardDesigns';
import { cardThemeList, IconButton, Screen, SCREEN_GUTTER, Text } from '@/design-system';

const GAP = 12;

/** Dev-only gallery of every card look, to compare against the real cards. */
export default function CardLooksScreen() {
  const { width } = useWindowDimensions();
  const cardWidth = (width - SCREEN_GUTTER * 2 - GAP) / 2;
  const groups = [
    { title: 'Plain looks', items: cardThemeList.map((t) => ({ ...t, bank: '', layer: 'plain' })) },
    { title: 'Card looks', items: ALL_CARD_DESIGNS.filter((d) => d.layer === 'product') },
    { title: 'Debit looks', items: ALL_CARD_DESIGNS.filter((d) => d.layer === 'debit') },
    { title: 'Bank colours', items: ALL_CARD_DESIGNS.filter((d) => d.layer === 'bank') },
  ];

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
        />
        <Text variant="headline">Card looks</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {groups.map((group) => (
          <View key={group.title} style={styles.group}>
            <Text variant="overline" color="inkMuted" uppercase>
              {group.title} · {group.items.length}
            </Text>
            <View style={styles.grid}>
              {group.items.map((look) => (
                <View key={look.id} style={{ width: cardWidth, gap: 4 }}>
                  <CardFace
                    width={cardWidth}
                    theme={look}
                    data={{
                      issuer:
                        look.layer === 'plain'
                          ? look.name
                          : `${look.bank.split(' ')[0]} ${look.name}`,
                      network: 'visa',
                      last4: '4242',
                      holderName: 'A KUMAR',
                      expiry: '12/30',
                    }}
                  />
                  <Text variant="caption" color="inkMuted" numberOfLines={1}>
                    {look.id}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  content: { paddingHorizontal: SCREEN_GUTTER, paddingBottom: 48, gap: 20 },
  group: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
