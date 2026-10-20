import { Bell, ChevronRight, CreditCard, FileText } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { GlassSurface, PressableScale, Sheet, Switch, Text, useTheme } from '@/design-system';

import { SettingsDivider, SettingsRow } from './SettingsList';

const LEAD_OPTIONS = [1, 3, 5, 7];

export interface ReminderSettings {
  remindersEnabled: boolean;
  billReminders: boolean;
  billLeadDays: number;
  cardExpiryReminders: boolean;
  documentExpiryReminders: boolean;
}

/** All reminder options in one panel. Bill timing is a single segmented row (Off / days). */
export function RemindersSheet({
  visible,
  values,
  onToggleReminders,
  onBillLeadDays,
  onBillReminders,
  onCardExpiry,
  onDocumentExpiry,
  onOpenUpcoming,
  onClose,
}: {
  visible: boolean;
  values: ReminderSettings;
  onToggleReminders: (on: boolean) => void;
  onBillLeadDays: (days: number) => void;
  onBillReminders: (on: boolean) => void;
  onCardExpiry: (on: boolean) => void;
  onDocumentExpiry: (on: boolean) => void;
  onOpenUpcoming: () => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const on = values.remindersEnabled;
  const billChoice = values.billReminders ? values.billLeadDays : 0;

  return (
    <Sheet visible={visible} onClose={onClose} title="Reminders">
      <View style={styles.body}>
        <Text color="inkMuted" align="center">
          Local notifications · nothing leaves the phone
        </Text>

        <GlassSurface style={styles.panel}>
          <SettingsRow icon={Bell} label="Reminders">
            <Switch value={on} onValueChange={onToggleReminders} accessibilityLabel="Reminders" />
          </SettingsRow>
        </GlassSurface>

        {/* Everything below stays visible but inactive while reminders are off. */}
        <View
          style={[styles.group, !on && styles.inactive]}
          pointerEvents={on ? 'auto' : 'none'}
          accessibilityElementsHidden={!on}
        >
          <Text variant="overline" color="inkMuted" uppercase style={styles.caption}>
            Bill due dates
          </Text>
          <View
            accessibilityRole="radiogroup"
            style={[styles.segments, { backgroundColor: colors.surfaceSunken }]}
          >
            {[0, ...LEAD_OPTIONS].map((days) => {
              const selected = billChoice === days;
              return (
                <PressableScale
                  key={days}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={days === 0 ? 'No bill reminders' : `${days} days before`}
                  scaleTo={0.94}
                  onPress={() => {
                    if (days === 0) {
                      onBillReminders(false);
                      return;
                    }
                    onBillReminders(true);
                    onBillLeadDays(days);
                  }}
                  style={[styles.segment, selected && { backgroundColor: colors.primary }]}
                >
                  <Text
                    variant="label"
                    align="center"
                    style={{ color: selected ? colors.onPrimary : colors.ink }}
                  >
                    {days === 0 ? 'Off' : `${days} day${days === 1 ? '' : 's'}`}
                  </Text>
                </PressableScale>
              );
            })}
          </View>

          <GlassSurface style={styles.panel}>
            <SettingsRow icon={CreditCard} label="Card expiry" hint="A month before">
              <Switch
                value={values.cardExpiryReminders}
                onValueChange={onCardExpiry}
                accessibilityLabel="Card expiry reminders"
              />
            </SettingsRow>
            <SettingsDivider />
            <SettingsRow icon={FileText} label="Document expiry" hint="90, 30 and 7 days before">
              <Switch
                value={values.documentExpiryReminders}
                onValueChange={onDocumentExpiry}
                accessibilityLabel="Document expiry reminders"
              />
            </SettingsRow>
          </GlassSurface>
        </View>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="See upcoming reminders"
          onPress={onOpenUpcoming}
          scaleTo={0.97}
          style={styles.link}
        >
          <Text variant="label" color="primary">
            See upcoming reminders
          </Text>
          <ChevronRight size={16} color={colors.primary} strokeWidth={2} />
        </PressableScale>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  panel: { paddingHorizontal: 16, paddingVertical: 4 },
  group: { gap: 10 },
  inactive: { opacity: 0.38 },
  caption: { paddingHorizontal: 4 },
  segments: { flexDirection: 'row', borderRadius: 999, padding: 4, gap: 4 },
  segment: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
  },
});
