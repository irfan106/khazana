import { type ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../theme';
import { spring } from '../tokens';
import { Text } from './Text';

const HEIGHT = 62;

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'placeholder'> {
  label: string;
  error?: string;
  helper?: string;
  /** Formats raw input for display (e.g. card number grouping). Receives and returns strings. */
  format?: (raw: string) => string;
  /** Node shown at the right edge (eye toggle, copy icon…). */
  accessory?: ReactNode;
}

/** Floating-label input. Label lifts on focus/value; error shakes the field. */
export function TextField({
  label,
  error,
  helper,
  format,
  accessory,
  value = '',
  onChangeText,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const { colors, typography, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const lift = useSharedValue(value ? 1 : 0);
  const focus = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    lift.set(withSpring(focused || value.length > 0 ? 1 : 0, spring.snappy));
    focus.set(withTiming(focused ? 1 : 0, { duration: 180 }));
  }, [focused, value, lift, focus]);

  useEffect(() => {
    if (!error) return;
    shake.set(
      withSequence(
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 50 }),
        withTiming(-5, { duration: 50 }),
        withTiming(5, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  }, [error, shake]);

  const hasError = Boolean(error);

  const fieldStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.get() }],
    borderColor: hasError
      ? colors.danger
      : interpolateColor(focus.get(), [0, 1], [colors.glassBorder, colors.primary]),
  }));

  const labelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(lift.get(), [0, 1], [0, -11]) },
      { scale: interpolate(lift.get(), [0, 1], [1, 0.78]) },
    ],
    color: hasError
      ? colors.danger
      : interpolateColor(focus.get(), [0, 1], [colors.inkMuted, colors.primary]),
  }));

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={[
          styles.field,
          { borderRadius: radius.md, backgroundColor: colors.surfaceStrong },
          fieldStyle,
        ]}
        onTouchEnd={() => inputRef.current?.focus()}
      >
        <View style={styles.inputArea}>
          <Animated.Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            style={[typography.body, styles.label, labelStyle]}
          >
            {label}
          </Animated.Text>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={(text) => onChangeText?.(format ? format(text) : text)}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            accessibilityLabel={label}
            placeholderTextColor={colors.inkSubtle}
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            maxFontSizeMultiplier={1.2}
            style={[typography.body, styles.input, { color: colors.ink }]}
            {...inputProps}
          />
        </View>
        {accessory != null && <View style={styles.accessory}>{accessory}</View>}
      </Animated.View>
      {hasError ? (
        <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)}>
          <Text variant="caption" color="danger" style={styles.message}>
            {error}
          </Text>
        </Animated.View>
      ) : helper ? (
        <Text variant="caption" color="inkMuted" style={styles.message}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  field: {
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 16,
  },
  inputArea: { flex: 1, height: '100%', justifyContent: 'center' },
  label: { position: 'absolute', left: 0, right: 0, transformOrigin: 'left center' },
  input: { paddingTop: 18, paddingBottom: 2, paddingHorizontal: 0, margin: 0 },
  accessory: { marginLeft: 12 },
  message: { paddingHorizontal: 4 },
});
