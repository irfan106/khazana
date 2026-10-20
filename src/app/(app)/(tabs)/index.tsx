import { router } from 'expo-router';
import { Bell, CreditCard, FileText, ScanLine, Search, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, TAB_BAR_CLEARANCE } from '@/components/common';
import {
  GlassSurface,
  IconButton,
  PressableScale,
  ProgressBar,
  riseIn,
  Screen,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useCards } from '@/hooks/useCards';
import { useDocuments } from '@/hooks/useDocuments';
import { type ReminderItem, useReminders } from '@/hooks/useReminders';
import type { LucideIcon } from 'lucide-react-native';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const enter = (index: number) => riseIn(index, { stagger: 70 });

export default function HomeScreen() {
  const toast = useToast();
  const { data: cards = [] } = useCards();
  const { data: documents = [] } = useDocuments();
  const [title] = useState(() => greeting());
  const { data: reminders = [] } = useReminders();
  const [now] = useState(() => Date.now());
  const upcoming = reminders.filter((reminder) => reminder.enabled).slice(0, 3);
  const dueSoon = reminders.some(
    (reminder) => reminder.enabled && new Date(reminder.fireAt).getTime() - now < 7 * 86_400_000,
  );

  const totalLimit = cards.reduce((sum, card) => sum + (card.creditLimit ?? 0), 0);
  const totalOutstanding = cards.reduce((sum, card) => sum + (card.outstanding ?? 0), 0);
  const utilization = totalLimit > 0 ? totalOutstanding / totalLimit : 0;
  const isEmpty = cards.length === 0 && documents.length === 0;

  const soon = (feature: string) =>
    toast.show({ message: `${feature} is coming in a later phase`, tone: 'info' });

  return (
    <Screen scroll contentStyle={styles.content} edges={['top']}>
      <Animated.View entering={enter(0)} style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="label" color="inkMuted">
            {title}
          </Text>
          <Text variant="title">Your Vaultlet</Text>
        </View>
        <IconButton
          icon={Search}
          accessibilityLabel="Search"
          onPress={() => router.push('/search')}
        />
        <IconButton
          icon={Bell}
          accessibilityLabel={dueSoon ? 'Reminders, some due this week' : 'Reminders'}
          badge={dueSoon}
          onPress={() => router.push('/reminders')}
        />
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <GlassSurface elevation="lifted" style={styles.summary}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryFigure}>
              <Text variant="label" color="inkMuted">
                Total credit limit
              </Text>
              <Text variant="figure" tabular>
                {inr.format(totalLimit / 100)}
              </Text>
            </View>
            <View style={styles.counts}>
              <CountPill icon={CreditCard} count={cards.length} label="Cards" />
              <CountPill icon={FileText} count={documents.length} label="Docs" />
            </View>
          </View>
          <View style={styles.utilization}>
            <View style={styles.spaceBetween}>
              <Text variant="caption" color="inkMuted">
                Used {inr.format(totalOutstanding / 100)}
              </Text>
              <Text variant="caption" color="inkMuted" tabular>
                {Math.round(utilization * 100)}%
              </Text>
            </View>
            <ProgressBar
              value={utilization}
              tone={utilization > 0.7 ? 'danger' : utilization > 0.3 ? 'warning' : 'primary'}
              accessibilityLabel="Credit utilization"
            />
          </View>
        </GlassSurface>
      </Animated.View>

      <Animated.View entering={enter(2)} style={styles.actions}>
        <QuickAction icon={CreditCard} label="Card" onPress={() => router.push('/cards/new')} />
        <QuickAction
          icon={FileText}
          label="Document"
          onPress={() => router.push('/documents/new')}
        />
        <QuickAction icon={ScanLine} label="Scan" onPress={() => soon('Scanning')} />
      </Animated.View>

      {isEmpty ? (
        <Animated.View entering={enter(3)}>
          <GlassSurface style={styles.emptyPanel}>
            <EmptyState
              icon={Sparkles}
              title="Start your Vaultlet"
              body="Add a card or a document. Everything stays encrypted on this phone."
              actionLabel="Add your first card"
              onAction={() => router.push('/cards/new')}
            />
          </GlassSurface>
        </Animated.View>
      ) : (
        <Animated.View entering={enter(3)} style={styles.section}>
          <View style={styles.sectionHead}>
            <Text variant="overline" color="inkMuted" uppercase>
              Upcoming
            </Text>
            {upcoming.length > 0 && (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => router.push('/reminders')}
              >
                <Text variant="caption" color="primary">
                  See all
                </Text>
              </Pressable>
            )}
          </View>
          <GlassSurface style={styles.panel}>
            {upcoming.length === 0 ? (
              <Text color="inkMuted">No bills or expiries coming up.</Text>
            ) : (
              upcoming.map((reminder) => (
                <UpcomingRow key={reminder.id} reminder={reminder} now={now} />
              ))
            )}
          </GlassSurface>
        </Animated.View>
      )}
    </Screen>
  );
}

function UpcomingRow({ reminder, now }: { reminder: ReminderItem; now: number }) {
  const { colors } = useTheme();
  const Icon = reminder.entityType === 'card' ? CreditCard : FileText;
  const date = new Date(reminder.fireAt);
  const days = Math.max(Math.ceil((date.getTime() - now) / 86_400_000), 0);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={reminder.title}
      scaleTo={0.98}
      style={styles.upcomingRow}
      onPress={() =>
        reminder.entityType === 'card'
          ? router.navigate({ pathname: '/cards', params: { focus: reminder.entityId } })
          : router.push({ pathname: '/documents/[id]', params: { id: reminder.entityId } })
      }
    >
      <View style={[styles.upcomingIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon size={16} color={colors.primary} strokeWidth={1.7} />
      </View>
      <Text numberOfLines={1} style={styles.upcomingTitle}>
        {reminder.title}
      </Text>
      <Text variant="caption" color={days <= 7 ? 'warning' : 'inkMuted'}>
        {days === 0 ? 'Today' : `${days}d`}
      </Text>
    </PressableScale>
  );
}

function CountPill({
  icon: Icon,
  count,
  label,
}: {
  icon: LucideIcon;
  count: number;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.countPill, { backgroundColor: colors.primarySoft }]}>
      <Icon size={14} color={colors.primary} strokeWidth={1.8} />
      <Text variant="label" color="primary" tabular>
        {count}
      </Text>
      <Text variant="caption" color="inkMuted">
        {label}
      </Text>
    </View>
  );
}

function QuickAction({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.flex}
    >
      <GlassSurface style={styles.quickAction}>
        <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>
          <Icon size={20} color={colors.primary} strokeWidth={1.7} />
        </View>
        <Text variant="label" align="center" numberOfLines={1}>
          {label}
        </Text>
      </GlassSurface>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingTop: 8, paddingBottom: TAB_BAR_CLEARANCE },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerText: { flex: 1 },
  summary: { padding: 20, gap: 18 },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  summaryFigure: { gap: 4, flexShrink: 1 },
  counts: { gap: 6, alignItems: 'flex-end' },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  utilization: { gap: 8 },
  spaceBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  quickAction: { alignItems: 'center', gap: 8, paddingVertical: 16, paddingHorizontal: 8 },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPanel: { paddingHorizontal: 8 },
  section: { gap: 10 },
  panel: { padding: 18, gap: 4 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  upcomingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  upcomingIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingTitle: { flex: 1 },
});
