import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { type CardTheme, radius, Text } from '@/design-system';

import { CARD_ASPECT_RATIO } from './CardFace';

interface CardBackProps {
  theme: CardTheme;
  width: number;
  /** Shown in the signature panel: masked dots, the revealed CVV, or a hint. */
  cvv?: string;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** Back of a card: magnetic stripe + signature panel with the CVV. */
export function CardBack({ theme, width, cvv = '•••', label = 'CVV', style }: CardBackProps) {
  const height = width / CARD_ASPECT_RATIO;
  const scale = width / 340;

  return (
    <View style={[styles.card, { width, height, borderRadius: radius.card * scale }, style]}>
      <LinearGradient
        colors={[...theme.colors].reverse() as unknown as CardTheme['colors']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.stripe, { height: 44 * scale, marginTop: 24 * scale }]} />
      <View style={[styles.signatureRow, { marginTop: 18 * scale, paddingHorizontal: 20 * scale }]}>
        <View style={[styles.signature, { height: 36 * scale, borderRadius: 4 * scale }]}>
          {Array.from({ length: 6 }, (_, index) => (
            <View key={index} style={[styles.signatureLine, { top: 6 * scale * (index + 0.5) }]} />
          ))}
        </View>
        <View
          style={[
            styles.cvvBox,
            {
              height: 36 * scale,
              minWidth: 64 * scale,
              borderRadius: 4 * scale,
              paddingHorizontal: 10 * scale,
            },
          ]}
        >
          <Text tabular style={{ color: '#0F1B2D', fontSize: 17 * scale, letterSpacing: 2 }}>
            {cvv}
          </Text>
        </View>
      </View>
      <Text
        variant="caption"
        style={[
          styles.label,
          { color: theme.foreground, fontSize: 11 * scale, right: 20 * scale, top: 128 * scale },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  stripe: { backgroundColor: 'rgba(10,14,22,0.88)' },
  signatureRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  signature: { flex: 1, backgroundColor: 'rgba(255,255,255,0.82)', overflow: 'hidden' },
  signatureLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(47,74,122,0.18)',
  },
  cvvBox: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', opacity: 0.85, letterSpacing: 1 },
});
