import { router } from 'expo-router';
import {
  BellOff,
  BellRing,
  CalendarClock,
  ChevronLeft,
  CreditCard,
  FileText,
  type LucideIcon,
  Target,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, FormSkeleton } from '@/components/common';
import {
  Button,
  GlassSurface,
  IconButton,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Switch,
  Text,
  useTheme,
  useAfterFirstFrame,
} from '@/design-system';
import {
  type ReminderItem,
  useNotificationPermission,
  useReminderPreferences,
  useReminders,
  useReminderToggle,
} from '@/hooks/useReminders';
import type { ReminderKind } from '@/interfaces';

const KIND_ICONS: Record<ReminderKind, LucideIcon> = {
  bill_due: CalendarClock,
  card_expiry: CreditCard,
  doc_expiry: FileText,
  milestone: Target,
  custom: BellRing,
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function whenLabel(item: ReminderItem, now = new Date()): string {
  const date = new Date(item.fireAt);
  const day = `${date.getDate()} ${MONTHS[date.getMonth()]!.slice(0, 3)}`;
  if (item.repeat === 'monthly') return `${day} · every month`;
  const days = Math.round((date.getTime() - now.getTime()) / 86_400_000);
  return days <= 0 ? `${day} · today` : `${day} · in ${days} day${days === 1 ? '' : 's'}`;
}

function groupByMonth(items: ReminderItem[]) {
  const groups: { label: string; items: ReminderItem[] }[] = [];
  for (const item of items) {
    const date = new Date(item.fireAt);
    const label = `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

export default function RemindersScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const preferences = useReminderPreferences();
  const { data: reminders = [], isLoading } = useReminders();
  // The list (it reconciles every reminder) mounts right after the screen slides in.
  const ready = useAfterFirstFrame();
  const toggle = useReminderToggle();
  const permission = useNotificationPermission();
  const [permissionState, setPermissionState] = useState<
    'granted' | 'denied' | 'undetermined' | null
  >(null);

  useEffect(() => {
    void permission.get().then(setPermissionState);
    // Check once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const askPermission = async () => {
    if (permissionState === 'denied') {
      await Linking.openSettings();
      return;
    }
    const granted = await permission.request();
    setPermissionState(granted ? 'granted' : 'denied');
  };

  const groups = groupByMonth(reminders);

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline">Reminders</Text>
        <View style={styles.spacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        {!preferences.enabled ? (
          <Banner
            icon={BellOff}
            title="Reminders are off"
            body="Turn them on in Settings to get bill and expiry alerts."
            action="Open settings"
            onAction={() => router.navigate('/settings')}
          />
        ) : permissionState && permissionState !== 'granted' ? (
          <Banner
            icon={BellRing}
            title="Allow notifications"
            body="Vaultlet needs permission to remind you. Nothing is sent anywhere — alerts are created on this phone."
            action={permissionState === 'denied' ? 'Open phone settings' : 'Allow'}
            onAction={askPermission}
          />
        ) : null}

        {isLoading || !ready ? (
          <FormSkeleton rows={4} inset={false} />
        ) : reminders.length === 0 ? (
          <Animated.View entering={riseIn(1)} style={styles.empty}>
            <EmptyState
              icon={CalendarClock}
              title="Nothing coming up"
              body="Add a due day to a credit card or an expiry date to a document, and reminders appear here."
            />
          </Animated.View>
        ) : (
          groups.map((group, groupIndex) => (
            <Animated.View
              key={group.label}
              entering={riseIn(groupIndex + 1, { stagger: 50 })}
              style={styles.group}
            >
              <Text variant="overline" color="inkMuted" uppercase style={styles.groupTitle}>
                {group.label}
              </Text>
              <GlassSurface style={styles.panel}>
                {group.items.map((item, index) => {
                  const Icon = KIND_ICONS[item.kind];
                  return (
                    <View key={item.id}>
                      {index > 0 && (
                        <View style={[styles.divider, { backgroundColor: colors.hairline }]} />
                      )}
                      <View style={styles.row}>
                        <PressableScale
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${item.title}`}
                          scaleTo={0.98}
                          style={styles.rowMain}
                          onPress={() =>
                            item.entityType === 'card'
                              ? router.navigate({
                                  pathname: '/cards',
                                  params: { focus: item.entityId },
                                })
                              : router.push({
                                  pathname: '/documents/[id]',
                                  params: { id: item.entityId },
                                })
                          }
                        >
                          <View
                            style={[
                              styles.icon,
                              {
                                backgroundColor: item.enabled
                                  ? colors.primarySoft
                                  : colors.surfaceSunken,
                              },
                            ]}
                          >
                            <Icon
                              size={18}
                              color={item.enabled ? colors.primary : colors.inkSubtle}
                              strokeWidth={1.7}
                            />
                          </View>
                          <View style={styles.rowText}>
                            <Text numberOfLines={2} color={item.enabled ? 'ink' : 'inkSubtle'}>
                              {item.title}
                            </Text>
                            <Text variant="caption" color="inkMuted">
                              {whenLabel(item)}
                            </Text>
                          </View>
                        </PressableScale>
                        <Switch
                          value={item.enabled}
                          onValueChange={(enabled) => toggle.mutate({ id: item.id, enabled })}
                          accessibilityLabel={`${item.title} reminder`}
                        />
                      </View>
                    </View>
                  );
                })}
              </GlassSurface>
            </Animated.View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function Banner({
  icon: Icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={riseIn(0)}>
      <GlassSurface style={styles.banner}>
        <View style={styles.bannerHead}>
          <View style={[styles.icon, { backgroundColor: colors.warningSoft }]}>
            <Icon size={18} color={colors.warning} strokeWidth={1.7} />
          </View>
          <Text variant="headline" style={styles.rowText}>
            {title}
          </Text>
        </View>
        <Text variant="caption" color="inkMuted">
          {body}
        </Text>
        <Button label={action} size="sm" variant="glass" onPress={onAction} />
      </GlassSurface>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  spacer: { width: 48 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 18, paddingTop: 4 },
  empty: { paddingTop: 80 },
  group: { gap: 10 },
  groupTitle: { paddingHorizontal: 4 },
  panel: { paddingHorizontal: 14, paddingVertical: 4 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 50 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  banner: { padding: 16, gap: 10 },
  bannerHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
