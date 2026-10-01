import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { fontFamily, Text } from '@/design-system';
import type { CardNetwork } from '@/interfaces';

interface NetworkLogoProps {
  network: CardNetwork;
  /** Logo height in px; widths scale from it. */
  size?: number;
  /** Monochrome wordmarks (Visa, RuPay…) use this colour. */
  color?: string;
}

/** Simplified network marks — recognisable at card scale, not official artwork. */
export function NetworkLogo({ network, size = 22, color = '#FFFFFF' }: NetworkLogoProps) {
  switch (network) {
    case 'mastercard':
      return (
        <Svg width={size * 1.6} height={size} viewBox="0 0 32 20" accessibilityLabel="Mastercard">
          <Circle cx={11} cy={10} r={9} fill="#EB001B" />
          <Circle cx={21} cy={10} r={9} fill="#F79E1B" />
          <Path d="M16 2.6a9 9 0 0 1 0 14.8a9 9 0 0 1 0-14.8z" fill="#FF5F00" />
        </Svg>
      );
    case 'rupay':
      return (
        <View style={styles.row} accessibilityLabel="RuPay">
          <Wordmark text="RuPay" size={size} color={color} />
          <Svg width={size * 0.55} height={size * 0.8} viewBox="0 0 11 16">
            <Path d="M2 1l6 7-6 7z" fill="#F7941D" />
            <Path d="M5 1l6 7-6 7z" fill="#009A4E" opacity={0.9} />
          </Svg>
        </View>
      );
    case 'amex':
      return (
        <View
          style={[styles.amex, { height: size, paddingHorizontal: size * 0.25 }]}
          accessibilityLabel="American Express"
        >
          <Wordmark text="AMEX" size={size * 0.8} color="#FFFFFF" />
        </View>
      );
    case 'visa':
      return <Wordmark text="VISA" size={size} color={color} heavy />;
    case 'discover':
      return <Wordmark text="DISCOVER" size={size * 0.7} color={color} />;
    case 'diners':
      return <Wordmark text="Diners Club" size={size * 0.75} color={color} />;
    case 'jcb':
      return <Wordmark text="JCB" size={size} color={color} heavy />;
    case 'maestro':
      return (
        <Svg width={size * 1.6} height={size} viewBox="0 0 32 20" accessibilityLabel="Maestro">
          <Circle cx={11} cy={10} r={9} fill="#0099DF" />
          <Circle cx={21} cy={10} r={9} fill="#ED0006" />
          <Path d="M16 2.6a9 9 0 0 1 0 14.8a9 9 0 0 1 0-14.8z" fill="#6C6BBD" />
        </Svg>
      );
    default:
      return null;
  }
}

function Wordmark({
  text,
  size,
  color,
  heavy,
}: {
  text: string;
  size: number;
  color: string;
  heavy?: boolean;
}) {
  return (
    <Text
      style={{
        color,
        fontFamily: heavy ? fontFamily.bold : fontFamily.semiBold,
        fontSize: size * 0.82,
        lineHeight: size,
        fontStyle: 'italic',
        letterSpacing: heavy ? 1 : 0.2,
        // Android clips the last italic glyph without a little trailing room.
        paddingRight: size * 0.18,
      }}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  amex: { backgroundColor: '#2E77BC', borderRadius: 4, justifyContent: 'center' },
});
