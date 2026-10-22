import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip, Text, TextField } from '@/design-system';
import { formatLongDate } from '@/utils/dates';

const PURPOSES = ['For KYC only', 'For visa application only', 'Not valid for any other use'];

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
};

/**
 * The line stamped across a shared copy, like writing "For KYC only" over a
 * photocopy, so it can't be reused elsewhere. Quick picks add today's date.
 */
export function ShareLabel({
  value,
  onChange,
}: {
  value: string;
  onChange: (label: string) => void;
}) {
  const [today] = useState(() => formatLongDate(todayIso()));
  return (
    <View style={styles.wrap}>
      <TextField
        label="Write across the copy"
        helper="Optional. Stops the copy being reused for something else."
        value={value}
        onChangeText={onChange}
        maxLength={60}
        autoCapitalize="sentences"
      />
      <View style={styles.chips}>
        {PURPOSES.map((purpose) => {
          const label = `${purpose} · ${today}`;
          return (
            <Chip
              key={purpose}
              label={purpose}
              selected={value === label}
              onPress={() => onChange(value === label ? '' : label)}
            />
          );
        })}
      </View>
      {value.trim() !== '' && (
        <Text variant="caption" color="inkMuted">
          Shows in red, at an angle, across every page.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
