import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import {
  type ScrollViewProps,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme';
import { SCREEN_GUTTER } from '../tokens';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView. */
  scroll?: boolean;
  /** Apply the horizontal screen gutter. */
  padded?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle' | 'children'>;
}

/** Root of every screen: misty canvas gradient + safe area (+ optional scroll). */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom'],
  contentStyle,
  scrollProps,
}: ScreenProps) {
  const { colors } = useTheme();
  const gutter = padded ? { paddingHorizontal: SCREEN_GUTTER } : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <LinearGradient
        colors={[colors.canvas, colors.canvas, colors.canvasDeep]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView edges={edges} style={styles.root}>
        {scroll ? (
          <Animated.ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            {...scrollProps}
            contentContainerStyle={[gutter, styles.scrollContent, contentStyle]}
          >
            {children}
          </Animated.ScrollView>
        ) : (
          <View style={[styles.root, gutter, contentStyle]}>{children}</View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1 },
});
