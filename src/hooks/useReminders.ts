import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';

import {
  configureNotifications,
  getNotificationPermission,
  listReminders,
  parseReminderTarget,
  type ReminderItem,
  type ReminderPreferences,
  type ReminderTarget,
  requestNotificationPermission,
  setReminderEnabled,
  syncReminders,
} from '@/services/notifications/scheduler';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';

import { useMilestones } from './useBenefits';
import { useCards } from './useCards';
import { useDocuments } from './useDocuments';

export type { ReminderItem } from '@/services/notifications/scheduler';

export const reminderKeys = { all: ['reminders'] as const };

export function useReminderPreferences(): ReminderPreferences & { enabled: boolean } {
  return useSettingsStore(
    useShallow((state) => ({
      enabled: state.remindersEnabled,
      bills: state.billReminders,
      cardExpiry: state.cardExpiryReminders,
      documentExpiry: state.documentExpiryReminders,
      billLeadDays: state.billLeadDays,
    })),
  );
}

function currentPreferences() {
  const state = useSettingsStore.getState();
  const preferences: ReminderPreferences = {
    bills: state.billReminders,
    cardExpiry: state.cardExpiryReminders,
    documentExpiry: state.documentExpiryReminders,
    billLeadDays: state.billLeadDays,
  };
  return { preferences, enabled: state.remindersEnabled };
}

/** Upcoming reminders (soonest first), as stored and toggled by the user. */
export function useReminders() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  const { enabled: _enabled, ...preferences } = useReminderPreferences();
  return useQuery<ReminderItem[]>({
    queryKey: [...reminderKeys.all, preferences],
    queryFn: () => listReminders(preferences),
    enabled: unlocked,
  });
}

export function useReminderToggle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      setReminderEnabled(id, enabled);
      const { preferences, enabled: on } = currentPreferences();
      await syncReminders(preferences, on);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: reminderKeys.all }),
  });
}

export function useNotificationPermission() {
  return { get: getNotificationPermission, request: requestNotificationPermission };
}

/**
 * Keeps OS notifications in step with the vault: runs after unlock and whenever
 * cards, documents, spend targets or reminder settings change. Mount once inside the app group.
 */
const REMINDER_SYNC_DELAY_MS = 1500;

export function useReminderSync(): void {
  const queryClient = useQueryClient();
  const { data: cards } = useCards();
  const { data: documents } = useDocuments();
  const { data: milestones } = useMilestones();
  const preferences = useReminderPreferences();
  const key = useMemo(() => JSON.stringify(preferences), [preferences]);

  useEffect(() => {
    if (!cards || !documents || !milestones) return;
    // Rescheduling touches every reminder; wait until the screen has settled, and
    // fold a burst of edits into one sync.
    const timer = setTimeout(() => {
      const { preferences: current, enabled } = currentPreferences();
      syncReminders(current, enabled)
        .then(() => queryClient.invalidateQueries({ queryKey: reminderKeys.all }))
        .catch(() => {
          // Scheduling is best effort; the next change or unlock retries.
        });
    }, REMINDER_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [cards, documents, milestones, key, queryClient]);
}

function openTarget(target: ReminderTarget) {
  if (target.entityType === 'card') {
    router.navigate({ pathname: '/cards', params: { focus: target.entityId } });
  } else {
    router.navigate({ pathname: '/documents/[id]', params: { id: target.entityId } });
  }
}

/**
 * Root-level: sets up notifications and routes a tapped reminder to its card or
 * document — straight away when unlocked, or right after the next unlock.
 */
export function useNotificationRouting(): void {
  const status = useSessionStore((state) => state.status);
  const pending = useRef<ReminderTarget | null>(null);
  const statusRef = useRef(status);

  useEffect(() => {
    statusRef.current = status;
    if (status === 'unlocked' && pending.current) {
      const target = pending.current;
      pending.current = null;
      // Let the app group mount before navigating into it.
      setTimeout(() => openTarget(target), 350);
    }
  }, [status]);

  useEffect(() => {
    void configureNotifications().catch(() => {});

    const handle = (response: Notifications.NotificationResponse | null) => {
      const target = parseReminderTarget(response?.notification.request.content.data);
      if (!target) return;
      Notifications.clearLastNotificationResponse();
      if (statusRef.current === 'unlocked') openTarget(target);
      else pending.current = target;
    };

    handle(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  }, []);
}
