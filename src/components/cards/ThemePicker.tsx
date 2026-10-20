import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { cardThemeList, PressableScale, Text, useTheme } from '@/design-system';

interface ThemePickerProps {
  value: string;
  onChange: (themeId: string) => void;
}

const SWATCH_WIDTH = 76;

/** Horizontal row of mini cards; the selected theme gets a ring + check. */
export function ThemePicker({ value, onChange }: ThemePickerProps) {
  const { colors, isDark } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {cardThemeList.map((theme) => {
        const selected = theme.id === value;
        return (
          <PressableScale
            key={theme.id}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${theme.name} theme`}
            onPress={() => onChange(theme.id)}
            scaleTo={0.94}
            style={styles.item}
          >
            <View style={[styles.ring, { borderColor: selected ? colors.primary : 'transparent' }]}>
              <LinearGradient
                colors={theme.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.swatch,
                  theme.edge && {
                    borderWidth: StyleSheet.hairlineWidth * 2,
                    borderColor: theme.edge,
                  },
                ]}
              >
                {selected && (
                  <View style={styles.check}>
                    <Check
                      size={14}
                      color={isDark ? colors.inkInverse : colors.primary}
                      strokeWidth={2.4}
                    />
                  </View>
                )}
              </LinearGradient>
            </View>
            <Text variant="caption" color={selected ? 'primary' : 'inkMuted'} numberOfLines={1}>
              {theme.name}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 4, paddingHorizontal: 2 },
  item: { alignItems: 'center', gap: 6, width: SWATCH_WIDTH + 8 },
  ring: { borderWidth: 2, borderRadius: 14, padding: 2 },
  swatch: {
    width: SWATCH_WIDTH,
    height: SWATCH_WIDTH / 1.586,
    borderRadius: 10,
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
});
