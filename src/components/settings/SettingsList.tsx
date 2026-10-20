import { Check, ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  Divider,
  GlassSurface,
  PressableScale,
  riseIn,
  Sheet,
  Text,
  useTheme,
} from '@/design-system';

/** Grouped settings panel with a small caption above it. */
export function SettingsSection({
  title,
  index = 0,
  children,
}: {
  title?: string;
  index?: number;
  children: ReactNode;
}) {
  return (
    <Animated.View entering={riseIn(index, { stagger: 60 })} style={styles.section}>
      {title && (
        <Text variant="overline" color="inkMuted" uppercase style={styles.sectionTitle}>
          {title}
        </Text>
      )}
      <GlassSurface style={styles.panel}>{children}</GlassSurface>
    </Animated.View>
  );
}

/** Hairline between rows, aligned with the row text. */
export function SettingsDivider() {
  return <Divider inset={50} />;
}

/**
 * One settings row: icon, label (+ optional hint), then either a control (children),
 * the current value with a chevron, or just a chevron.
 */
export function SettingsRow({
  icon: Icon,
  label,
  hint,
  hintTone = 'inkMuted',
  value,
  tone = 'default',
  onPress,
  children,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  hintTone?: 'inkMuted' | 'warning';
  /** Current value, shown on the right (implies a chevron). */
  value?: string;
  tone?: 'default' | 'danger';
  onPress?: () => void;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const danger = tone === 'danger';
  const content = (
    <View style={styles.row}>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft },
        ]}
      >
        <Icon size={18} color={danger ? colors.danger : colors.primary} strokeWidth={1.7} />
      </View>
      <View style={styles.rowText}>
        <Text color={danger ? 'danger' : 'ink'} numberOfLines={1}>
          {label}
        </Text>
        {hint && (
          <Text variant="caption" color={hintTone} numberOfLines={2}>
            {hint}
          </Text>
        )}
      </View>
      {value && (
        <Text color="inkMuted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      )}
      {children}
      {onPress && <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />}
    </View>
  );

  return onPress ? (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      scaleTo={0.98}
    >
      {content}
    </PressableScale>
  ) : (
    content
  );
}

export interface SheetOption<T> {
  value: T;
  label: string;
  hint?: string;
}

/** Bottom sheet with a short list of choices; picking one closes it. */
export function OptionSheet<T extends string | number>({
  visible,
  title,
  description,
  options,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  description?: string;
  options: SheetOption<T>[];
  value: T;
  onChange: (value: T) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.sheetBody}>
        {description && <Text color="inkMuted">{description}</Text>}
        <GlassSurface style={styles.options}>
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <View key={String(option.value)}>
                {index > 0 && <Divider />}
                <PressableScale
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.label}
                  scaleTo={0.98}
                  onPress={() => {
                    onChange(option.value);
                    onClose();
                  }}
                >
                  <View style={styles.option}>
                    <View style={styles.rowText}>
                      <Text variant={selected ? 'bodyStrong' : 'body'}>{option.label}</Text>
                      {option.hint && (
                        <Text variant="caption" color="inkMuted">
                          {option.hint}
                        </Text>
                      )}
                    </View>
                    {selected && <Check size={20} color={colors.primary} strokeWidth={2.2} />}
                  </View>
                </PressableScale>
              </View>
            );
          })}
        </GlassSurface>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  sectionTitle: { paddingHorizontal: 4 },
  panel: { paddingHorizontal: 16, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  value: { maxWidth: '45%', textAlign: 'right' },
  sheetBody: { gap: 14 },
  options: { paddingHorizontal: 16 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
});
