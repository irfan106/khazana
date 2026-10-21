import { ChevronDown } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { type Control, Controller } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { fadeIn, GlassSurface, PressableScale, Text, TextField, useTheme } from '@/design-system';
import type { CardKind } from '@/interfaces';
import { onlyDigits } from '@/utils/cardNetwork';
import { formatMoneyInput } from '@/utils/money';
import type { CardFormValues } from '@/validation/cardSchema';

export const KIND_OPTIONS: { value: CardKind; label: string }[] = [
  { value: 'credit', label: 'Credit' },
  { value: 'debit', label: 'Debit' },
  { value: 'prepaid', label: 'Prepaid' },
  { value: 'forex', label: 'Forex' },
];

/** Credit / Debit / Prepaid / Forex as one segmented control. */
export function KindSwitch({
  value,
  onChange,
}: {
  value: CardKind;
  onChange: (kind: CardKind) => void;
}) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.segments, { backgroundColor: colors.surfaceSunken, borderRadius: radius.md }]}
    >
      {KIND_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.label} card`}
            scaleTo={0.96}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              { borderRadius: radius.md - 4 },
              selected && { backgroundColor: colors.surfaceStrong },
            ]}
          >
            <Text variant="label" color={selected ? 'ink' : 'inkMuted'}>
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** "Card · Details · More" progress; steps already reached can be tapped. */
export function StepBar({
  steps,
  current,
  canOpen,
  onOpen,
}: {
  steps: string[];
  current: number;
  canOpen: (index: number) => boolean;
  onOpen: (index: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.steps}>
      {steps.map((label, index) => {
        const active = index === current;
        const done = index < current;
        const enabled = canOpen(index) && !active;
        return (
          <PressableScale
            key={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled: !enabled }}
            accessibilityLabel={`Step ${index + 1} of ${steps.length}: ${label}`}
            disabled={!enabled}
            scaleTo={0.96}
            onPress={() => onOpen(index)}
            style={styles.step}
          >
            <View
              style={[
                styles.stepLine,
                { backgroundColor: active || done ? colors.primary : colors.surfaceSunken },
              ]}
            />
            <Text variant="caption" color={active ? 'primary' : done ? 'ink' : 'inkSubtle'}>
              {label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** A tap-to-open optional section that shows a one-line summary when closed. */
export function MoreRow({
  title,
  summary,
  filled,
  open,
  onToggle,
  accessory,
  children,
}: {
  title: string;
  summary: string;
  filled: boolean;
  open: boolean;
  onToggle: () => void;
  accessory?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.more}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}: ${summary}`}
        scaleTo={0.98}
        onPress={onToggle}
        style={styles.moreHead}
      >
        <View style={styles.moreText}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption" color={filled ? 'inkMuted' : 'inkSubtle'} numberOfLines={1}>
            {summary}
          </Text>
        </View>
        {accessory}
        <ChevronDown
          size={20}
          color={colors.inkSubtle}
          strokeWidth={1.8}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </PressableScale>
      {open && (
        <Animated.View entering={fadeIn()} style={styles.moreBody}>
          {children}
        </Animated.View>
      )}
    </GlassSurface>
  );
}

type FormControl = Control<CardFormValues>;

export function MoneyField({
  control,
  name,
  label,
}: {
  control: FormControl;
  name: 'creditLimit' | 'outstanding';
  label: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={formatMoneyInput}
          keyboardType="decimal-pad"
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function DayField({
  control,
  name,
  label,
}: {
  control: FormControl;
  name: 'statementDay' | 'dueDay';
  label: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          value={field.value}
          onBlur={field.onBlur}
          onChangeText={field.onChange}
          format={(text) => onlyDigits(text).slice(0, 2)}
          keyboardType="number-pad"
          maxLength={2}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

/** 1 → "1st", 22 → "22nd". */
export function ordinal(day: number): string {
  const teen = day % 100 >= 11 && day % 100 <= 13;
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10];
  return `${day}${suffix ?? 'th'}`;
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', padding: 4, gap: 4 },
  segment: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: 8 },
  step: { flex: 1, gap: 6 },
  stepLine: { height: 4, borderRadius: 2 },
  more: { paddingHorizontal: 16, paddingVertical: 4 },
  moreHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  moreText: { flex: 1, gap: 2 },
  moreBody: { gap: 12, paddingBottom: 14 },
});
