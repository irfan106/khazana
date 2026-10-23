import { Check } from 'lucide-react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { CardFace } from '@/components/cards';
import {
  Button,
  cardThemeList,
  cardThemes,
  type CardThemeId,
  DEFAULT_CARD_THEME,
  PressableScale,
  Sheet,
  Text,
  useTheme,
} from '@/design-system';

const SHEET_PADDING = 20;
const GRID_GAP = 12;
const COLUMNS = 3;
/** The preview card takes this share of the sheet's width. */
const PREVIEW_SHARE = 0.72;

const SAMPLE = {
  issuer: 'Your card',
  network: 'visa' as const,
  last4: '4242',
  holderName: 'YOUR NAME',
  expiry: '12/30',
};

/** Pick the look new cards start with: live preview on top, every look in a grid below. */
export function CardLookSheet({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: string;
  onChange: (id: CardThemeId) => void;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const inner = width - SHEET_PADDING * 2;
  const tileWidth = (inner - GRID_GAP * (COLUMNS - 1)) / COLUMNS;
  const selected = cardThemes[value as CardThemeId] ?? cardThemes[DEFAULT_CARD_THEME];

  return (
    <Sheet visible={visible} onClose={onClose} title="Default card look" deferContentHeight={360}>
      <View style={styles.body}>
        <Text color="inkMuted" align="center">
          New cards start with this look. You can change any card later.
        </Text>

        <View style={styles.preview}>
          {/* Keyed by theme so each change fades in. */}
          <Animated.View key={selected.id} entering={FadeIn.duration(220)}>
            <CardFace data={SAMPLE} theme={selected} width={inner * PREVIEW_SHARE} />
          </Animated.View>
        </View>

        <View style={styles.grid}>
          {cardThemeList.map((theme) => {
            const isSelected = theme.id === selected.id;
            return (
              <PressableScale
                key={theme.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${theme.name} card look`}
                onPress={() => onChange(theme.id)}
                scaleTo={0.94}
                style={[styles.tile, { width: tileWidth }]}
              >
                <View
                  style={[
                    styles.ring,
                    { borderColor: isSelected ? colors.primary : 'transparent' },
                  ]}
                >
                  <CardFace
                    data={{ issuer: '', network: 'other', last4: '' }}
                    theme={theme}
                    width={tileWidth - 8}
                  />
                  {isSelected && (
                    <View style={[styles.check, { backgroundColor: colors.primary }]}>
                      <Check size={12} color={colors.onPrimary} strokeWidth={2.6} />
                    </View>
                  )}
                </View>
                <Text
                  variant="caption"
                  color={isSelected ? 'ink' : 'inkMuted'}
                  align="center"
                  numberOfLines={1}
                >
                  {theme.name}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        <Button label="Done" fullWidth onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 18 },
  preview: { alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  tile: { alignItems: 'center', gap: 6 },
  ring: { borderWidth: 2, borderRadius: 14, padding: 2 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
