import { Delete, Fingerprint, ScanFace } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text, useTheme } from '@/design-system';

export type BiometricKeyKind = 'face' | 'fingerprint';

interface PinPadProps {
  onDigit: (digit: string) => void;
  onDelete: () => void;
  /** Clears all digits (long-press on delete). */
  onClear?: () => void;
  /** Shows the biometric key in the bottom-left slot. */
  biometric?: BiometricKeyKind | null;
  onBiometric?: () => void;
  disabled?: boolean;
}

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

const KEY_SIZE = 78;

export function PinPad({
  onDigit,
  onDelete,
  onClear,
  biometric,
  onBiometric,
  disabled = false,
}: PinPadProps) {
  const { colors } = useTheme();
  const BiometricIcon = biometric === 'face' ? ScanFace : Fingerprint;

  return (
    <View style={styles.pad}>
      {ROWS.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((digit) => (
            <DigitKey key={digit} digit={digit} onPress={onDigit} disabled={disabled} />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        {biometric && onBiometric ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={
              biometric === 'face' ? 'Unlock with Face ID' : 'Unlock with fingerprint'
            }
            onPress={onBiometric}
            disabled={disabled}
            haptic="light"
            scaleTo={0.9}
            style={styles.key}
          >
            <BiometricIcon size={30} color={colors.primary} strokeWidth={1.6} />
          </PressableScale>
        ) : (
          <View style={styles.key} />
        )}
        <DigitKey digit="0" onPress={onDigit} disabled={disabled} />
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Delete digit"
          accessibilityHint="Long press to clear"
          onPress={onDelete}
          onLongPress={onClear}
          disabled={disabled}
          scaleTo={0.9}
          style={styles.key}
        >
          <Delete size={26} color={colors.ink} strokeWidth={1.6} />
        </PressableScale>
      </View>
    </View>
  );
}

function DigitKey({
  digit,
  onPress,
  disabled,
}: {
  digit: string;
  onPress: (digit: string) => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="keyboardkey"
      accessibilityLabel={digit}
      onPress={() => onPress(digit)}
      disabled={disabled}
      scaleTo={0.9}
      style={[
        styles.key,
        styles.digitKey,
        { backgroundColor: colors.surface, borderColor: colors.glassBorder },
      ]}
    >
      <Text variant="title" style={styles.digit}>
        {digit}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pad: { gap: 16, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: 26 },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitKey: { borderWidth: StyleSheet.hairlineWidth * 2 },
  digit: { fontSize: 30, lineHeight: 36 },
});
