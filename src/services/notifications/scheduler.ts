import * as Notifications from 'expo-notifications';

import { repositories } from '../repositories';
import {
  planReminders,
  type PlannedReminder,
  REMINDER_HOUR,
  type ReminderPreferences,
} from './reminderPlan';
import { reconcileReminderRows, type ReminderItem } from './reminderRows';

export type { ReminderPreferences } from './reminderPlan';
export type { ReminderItem } from './reminderRows';

export const REMINDER_CHANNEL_ID = 'reminders';

/** Where a tapped notification should take the user (after unlock). */
export interface ReminderTarget {
  entityType: 'card' | 'document';
  entityId: string;
}

/** Call once at app start: foreground presentation + Android channel. */
export async function configureNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Reminders',
    description: 'Bill due dates and expiring cards or documents',
    importance: Notifications.AndroidImportance.DEFAULT,
    // Hide details on a locked lock screen; titles are safe but still personal.
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
}

export async function getNotificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  const status = await Notifications.getPermissionsAsync();
  if (status.granted) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestNotificationPermission(): Promise<boolean> {
  const status = await Notifications.requestPermissionsAsync();
  return status.granted;
}

function planFromVault(preferences: ReminderPreferences): PlannedReminder[] {
  const repos = repositories();
  // Family members' things say whose they are: "Priya's HDFC bill…".
  const names = new Map(
    repos.profiles
      .list()
      .filter((profile) => profile.relation !== 'self')
      .map((profile) => [profile.id, profile.name]),
  );
  const ownerName = (item: { profileId: string }) => names.get(item.profileId) ?? null;
  return planReminders(
    repos.cards.list().map((card) => ({ ...card, ownerName: ownerName(card) })),
    repos.documents.list().map((document) => ({ ...document, ownerName: ownerName(document) })),
    preferences,
    new Date(),
    repos.milestones.list(),
  );
}

/** Reminders as the reminders screen shows them. Requires an unlocked vault. */
export function listReminders(preferences: ReminderPreferences): ReminderItem[] {
  return reconcileReminderRows(repositories().reminders, planFromVault(preferences));
}

export function setReminderEnabled(id: string, enabled: boolean): void {
  repositories().reminders.update(id, { enabled });
}

let syncing: Promise<void> | null = null;
let queued = false;

/**
 * Recomputes every reminder and re-registers OS notifications (idempotent).
 * Runs after unlock, after any card / document change, and when settings change.
 * Overlapping calls collapse into one follow-up run.
 */
export function syncReminders(preferences: ReminderPreferences, enabled: boolean): Promise<void> {
  if (syncing) {
    queued = true;
    return syncing;
  }
  syncing = (async () => {
    try {
      do {
        queued = false;
        await runSync(preferences, enabled);
      } while (queued);
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

async function runSync(preferences: ReminderPreferences, enabled: boolean): Promise<void> {
  const repo = repositories().reminders;
  const items = reconcileReminderRows(repo, planFromVault(preferences));
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;

  for (const item of items) {
    if (!item.enabled) continue;
    const data: ReminderTarget & Record<string, unknown> = {
      entityType: item.entityType,
      entityId: item.entityId,
    };
    const trigger: Notifications.NotificationTriggerInput =
      item.repeat === 'monthly' && item.monthlyDay
        ? {
            type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
            day: item.monthlyDay,
            hour: REMINDER_HOUR,
            minute: 0,
            channelId: REMINDER_CHANNEL_ID,
          }
        : {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(item.fireAt),
            channelId: REMINDER_CHANNEL_ID,
          };
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: { title: item.title, body: item.body, data },
      trigger,
    });
    repo.update(item.id, { notificationId });
  }
}

/** On wipe: nothing should fire for data that no longer exists. */
export function cancelAllReminders(): Promise<void> {
  return Notifications.cancelAllScheduledNotificationsAsync();
}

export function parseReminderTarget(data: unknown): ReminderTarget | null {
  if (!data || typeof data !== 'object') return null;
  const { entityType, entityId } = data as Record<string, unknown>;
  if ((entityType === 'card' || entityType === 'document') && typeof entityId === 'string') {
    return { entityType, entityId };
  }
  return null;
}
