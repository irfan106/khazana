import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { type CardTheme, cardThemeList, PressableScale, Text, useTheme } from '@/design-system';

import { CardArt } from './CardArt';

interface ThemePickerProps {
  value: string;
  onChange: (themeId: string) => void;
  /** Looks that match this card (its product, then its bank), shown first. */
  suggestions?: CardTheme[];
}

const SWATCH_WIDTH = 76;

/** A card look as a small card-shaped swatch, optionally ticked. */
export function LookSwatch({
  theme,
  width = SWATCH_WIDTH,
  checked = false,
}: {
  theme: CardTheme;
  width?: number;
  checked?: boolean;
}) {
  const { colors, isDark } = useTheme();
  return (
    <LinearGradient
      colors={theme.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.swatch,
        { width, height: width / 1.586, borderRadius: Math.max(6, width / 7.6) },
        theme.edge && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.edge },
      ]}
    >
      <CardArt art={theme.art} />
      {checked && (
        <View style={styles.check}>
          <Check size={14} color={isDark ? colors.inkInverse : colors.primary} strokeWidth={2.4} />
        </View>
      )}
    </LinearGradient>
  );
}

/** Horizontal row of mini cards; the selected theme gets a ring + check. */
export function ThemePicker({ value, onChange, suggestions = [] }: ThemePickerProps) {
  const { colors } = useTheme();
  const suggestedIds = new Set(suggestions.map((theme) => theme.id));
  const themes = [...suggestions, ...cardThemeList.filter((theme) => !suggestedIds.has(theme.id))];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {themes.map((theme) => {
        const selected = theme.id === value;
        const suggested = suggestedIds.has(theme.id);
        return (
          <PressableScale
            key={theme.id}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${theme.name} look${suggested ? ', matches this card' : ''}`}
            onPress={() => onChange(theme.id)}
            scaleTo={0.94}
            style={styles.item}
          >
            <View style={[styles.ring, { borderColor: selected ? colors.primary : 'transparent' }]}>
              <LookSwatch theme={theme} checked={selected} />
            </View>
            <Text variant="caption" color={selected ? 'primary' : 'inkMuted'} numberOfLines={1}>
              {theme.name}
            </Text>
            {suggested && (
              <Text variant="caption" color="success" style={styles.match}>
                Matches
              </Text>
            )}
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 4, paddingHorizontal: 2 },
  item: { alignItems: 'center', gap: 4, width: SWATCH_WIDTH + 8 },
  ring: { borderWidth: 2, borderRadius: 14, padding: 2 },
  swatch: {
    overflow: 'hidden',
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    padding: 6,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  match: { fontSize: 10, lineHeight: 12, marginTop: -2 },
});
