import { LinearGradient } from 'expo-linear-gradient';
import { Nfc, Snowflake } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { type CardTheme, fontFamily, radius, Text } from '@/design-system';
import type { Tilt } from '@/hooks/useTilt';
import type { CardKind, CardNetwork } from '@/interfaces';
import { formatCardNumber, maskCardNumber } from '@/utils/cardNetwork';

import { CardArt } from './CardArt';
import { NetworkLogo } from './NetworkLogo';

export const CARD_ASPECT_RATIO = 1.586; // ISO/IEC 7810 ID-1

/** Below this the printed type is too small to read, so mini cards skip it. */
const KIND_MIN_WIDTH = 200;

const KIND_PRINT: Record<CardKind, string> = {
  credit: 'CREDIT',
  debit: 'DEBIT',
  prepaid: 'PREPAID',
  forex: 'FOREX',
};

export interface CardFaceData {
  issuer: string;
  network: CardNetwork;
  /** Printed under the network logo, like on the real card. */
  kind?: CardKind;
  last4: string;
  holderName?: string;
  /** "MM/YY". */
  expiry?: string;
  frozen?: boolean;
  /** Digits only. When set, the full number replaces the masked one. */
  fullNumber?: string;
  /** Shown next to the expiry when revealed ('—' when none is saved). */
  revealedCvv?: string;
}

interface CardFaceProps {
  data: CardFaceData;
  theme: CardTheme;
  width: number;
  /** When provided, a specular band follows the device lean. */
  tilt?: Tilt;
  style?: StyleProp<ViewStyle>;
}

/** Front of a card: gradient, chip, contactless, network, masked number. */
export const CardFace = memo(function CardFace({ data, theme, width, tilt, style }: CardFaceProps) {
  const height = width / CARD_ASPECT_RATIO;
  const scale = width / 340;
  const fg = theme.foreground;

  return (
    <View
      style={[
        styles.card,
        { width, height, borderRadius: radius.card * scale, padding: 20 * scale },
        theme.edge && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.edge },
        style,
      ]}
    >
      <LinearGradient
        colors={theme.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 0.7 }}
        style={StyleSheet.absoluteFill}
      />
      <CardArt art={theme.art} />
      {tilt && <Shine tilt={tilt} width={width} height={height} intensity={theme.shine} />}

      <View style={styles.row}>
        <Text
          variant="label"
          numberOfLines={1}
          style={[styles.issuer, { color: fg, fontSize: 15 * scale }]}
        >
          {data.issuer}
        </Text>
        <NetworkLogo network={data.network} size={22 * scale} color={fg} />
      </View>
      {data.kind && width >= KIND_MIN_WIDTH && (
        <Text
          variant="caption"
          numberOfLines={1}
          style={[
            styles.kind,
            {
              color: fg,
              top: 46 * scale,
              right: 20 * scale,
              fontSize: 9 * scale,
              lineHeight: 12 * scale,
              letterSpacing: 1.6 * scale,
            },
          ]}
        >
          {KIND_PRINT[data.kind]}
        </Text>
      )}

      <View style={[styles.row, { marginTop: 16 * scale }]}>
        <Chip scale={scale} light={isDarkColor(fg)} />
        <Nfc size={22 * scale} color={fg} strokeWidth={1.6} style={styles.contactless} />
      </View>

      <View style={styles.bottom}>
        <Text
          variant="headline"
          tabular
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ color: fg, fontSize: 19 * scale, letterSpacing: 1.6 * scale }}
        >
          {data.fullNumber
            ? formatCardNumber(data.fullNumber, data.network)
            : maskCardNumber(data.last4, data.network)}
        </Text>
        <View style={[styles.row, { marginTop: 8 * scale }]}>
          <Text
            variant="caption"
            uppercase
            numberOfLines={1}
            style={[styles.meta, { color: fg, fontSize: 11 * scale }]}
          >
            {data.holderName || ' '}
          </Text>
          <Text
            variant="caption"
            tabular
            style={[styles.metaRight, { color: fg, fontSize: 11 * scale }]}
          >
            {data.revealedCvv != null ? `CVV ${data.revealedCvv}   ` : ''}
            {data.expiry ?? ''}
          </Text>
        </View>
      </View>

      {data.frozen && <FrozenOverlay scale={scale} />}
    </View>
  );
});

/** True for dark text colours, i.e. a light card. */
function isDarkColor(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return false;
  const value = parseInt(match[1]!, 16);
  const luminance = 0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255);
  return luminance < 110;
}

function Chip({ scale, light }: { scale: number; light: boolean }) {
  // A frosted chip vanishes on white cards, so light cards get a gold one.
  const line = light ? CHIP_LINE_GOLD : CHIP_LINE;
  return (
    <View
      style={[
        styles.chip,
        { width: 42 * scale, height: 32 * scale, borderRadius: 7 * scale, borderColor: line },
        light && { backgroundColor: CHIP_GOLD },
      ]}
    >
      <View style={[styles.chipLine, { top: '33%', backgroundColor: line }]} />
      <View style={[styles.chipLine, { top: '66%', backgroundColor: line }]} />
      <View style={[styles.chipCenter, { borderColor: line }]} />
    </View>
  );
}

function Shine({
  tilt,
  width,
  height,
  intensity,
}: {
  tilt: Tilt;
  width: number;
  height: number;
  intensity: number;
}) {
  const bandStyle = useAnimatedStyle(() => ({
    opacity: intensity,
    transform: [
      { translateX: interpolate(tilt.x.get(), [-1, 1], [-width * 0.9, width * 0.9]) },
      { translateY: interpolate(tilt.y.get(), [-1, 1], [-height * 0.3, height * 0.3]) },
      { rotate: '24deg' },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.shine,
        { width: width * 0.55, height: height * 2.2, left: width * 0.22, top: -height * 0.6 },
        bandStyle,
      ]}
    >
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

function FrozenOverlay({ scale }: { scale: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.frozen]} pointerEvents="none">
      <View
        style={[styles.frozenPill, { paddingHorizontal: 10 * scale, paddingVertical: 4 * scale }]}
      >
        <Snowflake size={14 * scale} color="#2F4A7A" strokeWidth={2} />
        <Text variant="caption" style={{ color: '#2F4A7A', fontSize: 12 * scale }}>
          Frozen
        </Text>
      </View>
    </View>
  );
}

const CHIP_LINE = 'rgba(255,255,255,0.55)';
const CHIP_GOLD = '#D8BE7E';
const CHIP_LINE_GOLD = 'rgba(110,84,30,0.55)';

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  issuer: { flexShrink: 1, marginRight: 12 },
  contactless: { opacity: 0.85 },
  kind: { position: 'absolute', opacity: 0.8, fontFamily: fontFamily.semiBold },
  bottom: { marginTop: 'auto' },
  meta: { opacity: 0.85, letterSpacing: 1, flexShrink: 1 },
  metaRight: { opacity: 0.85 },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.38)',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: CHIP_LINE,
    overflow: 'hidden',
  },
  chipLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: CHIP_LINE,
  },
  chipCenter: {
    position: 'absolute',
    left: '35%',
    right: '35%',
    top: 0,
    bottom: 0,
    borderLeftWidth: StyleSheet.hairlineWidth * 2,
    borderRightWidth: StyleSheet.hairlineWidth * 2,
    borderColor: CHIP_LINE,
  },
  shine: { position: 'absolute' },
  frozen: {
    backgroundColor: 'rgba(214,228,245,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frozenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
});
