import { LinearGradient } from 'expo-linear-gradient';
import { Nfc } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { type CardTheme, radius, Text } from '@/design-system';

export const CARD_ASPECT_RATIO = 1.586; // ISO/IEC 7810 ID-1

interface CardVisualProps {
  theme: CardTheme;
  width: number;
  issuer?: string;
  networkLabel?: string;
  last4?: string;
  holderName?: string;
  expiry?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Static card face (gradient, chip, contactless, number).
 * Phase 4 layers Skia shine + tilt on top of this for the focused card.
 */
export function CardVisual({
  theme,
  width,
  issuer = 'Khazana',
  networkLabel = 'VISA',
  last4 = '4125',
  holderName,
  expiry,
  style,
}: CardVisualProps) {
  const height = width / CARD_ASPECT_RATIO;
  const scale = width / 340;
  const fg = theme.foreground;

  return (
    <View
      style={[
        styles.card,
        { width, height, borderRadius: radius.card * scale, padding: 20 * scale },
        style,
      ]}
    >
      <LinearGradient
        colors={theme.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Soft top-left highlight for depth. */}
      <LinearGradient
        colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 0.7 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.row}>
        <Text variant="label" style={{ color: fg, fontSize: 14 * scale }} numberOfLines={1}>
          {issuer}
        </Text>
        <Text
          variant="headline"
          style={{ color: fg, fontSize: 20 * scale, fontStyle: 'italic', letterSpacing: 1 }}
        >
          {networkLabel}
        </Text>
      </View>

      <View style={[styles.row, { marginTop: 14 * scale }]}>
        <View
          style={[styles.chip, { width: 42 * scale, height: 32 * scale, borderRadius: 7 * scale }]}
        >
          <View style={[styles.chipLine, { top: '33%' }]} />
          <View style={[styles.chipLine, { top: '66%' }]} />
          <View style={styles.chipCenter} />
        </View>
        <Nfc size={22 * scale} color={fg} strokeWidth={1.6} style={{ opacity: 0.85 }} />
      </View>

      <View style={styles.bottom}>
        <Text
          variant="headline"
          tabular
          style={{ color: fg, fontSize: 19 * scale, letterSpacing: 2.2 * scale }}
        >
          •••• •••• •••• {last4}
        </Text>
        {(holderName || expiry) && (
          <View style={[styles.row, { marginTop: 8 * scale }]}>
            <Text
              variant="caption"
              uppercase
              style={{ color: fg, opacity: 0.85, fontSize: 11 * scale, letterSpacing: 1 }}
              numberOfLines={1}
            >
              {holderName ?? ''}
            </Text>
            <Text
              variant="caption"
              tabular
              style={{ color: fg, opacity: 0.85, fontSize: 11 * scale }}
            >
              {expiry ?? ''}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.38)',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.55)',
    overflow: 'hidden',
  },
  chipLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  chipCenter: {
    position: 'absolute',
    left: '35%',
    right: '35%',
    top: 0,
    bottom: 0,
    borderLeftWidth: StyleSheet.hairlineWidth * 2,
    borderRightWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  bottom: { marginTop: 'auto' },
});
