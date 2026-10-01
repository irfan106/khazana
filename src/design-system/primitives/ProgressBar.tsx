import { Canvas, Group, Path, RoundedRect, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import {
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../theme';
import { easing } from '../tokens';

export interface ProgressBarProps {
  /** 0–1. */
  value: number;
  height?: number;
  /** Diagonal hatch fill, as in the card-limit design. */
  striped?: boolean;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
  delay?: number;
  accessibilityLabel?: string;
}

const STRIPE_GAP = 6;

/** Skia progress bar: animated fill grows from 0 to `value` on mount / change. */
export function ProgressBar({
  value,
  height = 14,
  striped = true,
  tone = 'primary',
  delay = 0,
  accessibilityLabel,
}: ProgressBarProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const clamped = Math.min(Math.max(value, 0), 1);
  const progress = useSharedValue(reducedMotion ? clamped : 0);

  useEffect(() => {
    progress.set(
      reducedMotion
        ? clamped
        : withDelay(delay, withTiming(clamped, { duration: 900, easing: easing.standard })),
    );
  }, [clamped, delay, progress, reducedMotion]);

  // Nothing at 0%; otherwise at least a full rounded cap so tiny values stay visible.
  const fillWidth = useDerivedValue(() => {
    const raw = progress.get() * width;
    return raw < 0.5 ? 0 : Math.max(raw, height);
  });
  const fillColor = colors[tone];
  const radiusPx = height / 2;

  const stripes = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    for (let x = -height; x < width + height; x += STRIPE_GAP) {
      builder.moveTo(x, height).lineTo(x + height, 0);
    }
    return builder.build();
  }, [width, height]);

  const clip = useDerivedValue(() => {
    const rect = Skia.XYWHRect(0, 0, fillWidth.get(), height);
    return Skia.RRectXY(rect, radiusPx, radiusPx);
  });

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.container, { height }]}
    >
      {width > 0 && (
        <Canvas style={StyleSheet.absoluteFill}>
          <RoundedRect
            x={0}
            y={0}
            width={width}
            height={height}
            r={radiusPx}
            color={colors.surfaceSunken}
          />
          <Group clip={clip}>
            {striped ? (
              <Path path={stripes} color={fillColor} style="stroke" strokeWidth={1.6} />
            ) : (
              <RoundedRect
                x={0}
                y={0}
                width={width}
                height={height}
                r={radiusPx}
                color={fillColor}
              />
            )}
          </Group>
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch' },
});
