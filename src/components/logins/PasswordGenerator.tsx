import { Check, RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button, Chip, fadeIn, fontFamily, Text, useTheme } from '@/design-system';
import { useGeneratePassword } from '@/hooks/useLogins';
import {
  DEFAULT_PASSWORD_OPTIONS,
  PASSWORD_LENGTHS,
  type PasswordOptions,
} from '@/utils/passwords';

/** Inline generator: preview, length and character choices, then "Use password". */
export function PasswordGenerator({ onUse }: { onUse: (password: string) => void }) {
  const { colors, radius, haptics } = useTheme();
  const generate = useGeneratePassword();
  const [options, setOptions] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [password, setPassword] = useState(() => generate(DEFAULT_PASSWORD_OPTIONS));

  const change = (next: Partial<PasswordOptions>) => {
    const merged = { ...options, ...next };
    setOptions(merged);
    setPassword(generate(merged));
  };

  return (
    <Animated.View
      entering={fadeIn()}
      style={[styles.panel, { backgroundColor: colors.surfaceSunken, borderRadius: radius.lg }]}
    >
      <View style={styles.preview}>
        <Text
          selectable={false}
          style={[styles.password, { color: colors.ink }]}
          accessibilityLabel="Generated password"
        >
          {password}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Generate another"
          hitSlop={10}
          onPress={() => {
            haptics.impact('light');
            setPassword(generate(options));
          }}
        >
          <RefreshCw size={20} color={colors.inkMuted} strokeWidth={1.8} />
        </Pressable>
      </View>

      <Text variant="caption" color="inkMuted">
        Length
      </Text>
      <View style={styles.chips}>
        {PASSWORD_LENGTHS.map((length) => (
          <Chip
            key={length}
            label={String(length)}
            selected={options.length === length}
            onPress={() => change({ length })}
          />
        ))}
      </View>
      <View style={styles.chips}>
        <Chip
          label="Numbers"
          selected={options.digits}
          onPress={() => change({ digits: !options.digits })}
        />
        <Chip
          label="Symbols"
          selected={options.symbols}
          onPress={() => change({ symbols: !options.symbols })}
        />
      </View>
      <Button label="Use this password" icon={Check} fullWidth onPress={() => onUse(password)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 10 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 4 },
  password: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 18,
    lineHeight: 26,
    letterSpacing: 1,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
