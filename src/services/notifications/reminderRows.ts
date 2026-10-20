import type { Reminder } from '../../interfaces';
import type { ReminderRepository } from '../repositories/reminderRepository';
import { type PlannedReminder, reminderKey } from './reminderPlan';

export interface ReminderItem extends PlannedReminder {
  id: string;
  enabled: boolean;
}

/**
 * Makes stored reminder rows match the plan: keeps the user's on/off choice for
 * reminders that still apply, adds new ones, removes stale ones.
 */
export function reconcileReminderRows(
  repo: Pick<ReminderRepository, 'list' | 'create' | 'update' | 'remove'>,
  planned: PlannedReminder[],
): ReminderItem[] {
  const existing = new Map<string, Reminder>();
  for (const row of repo.list()) {
    const key = reminderKey(row.entityType, row.entityId, row.kind, row.leadDays);
    if (existing.has(key)) repo.remove(row.id);
    else existing.set(key, row);
  }

  const items: ReminderItem[] = [];
  for (const plan of planned) {
    const row = existing.get(plan.key);
    existing.delete(plan.key);
    const stored =
      row == null
        ? repo.create({
            entityType: plan.entityType,
            entityId: plan.entityId,
            kind: plan.kind,
            leadDays: plan.leadDays,
            fireAt: plan.fireAt,
            repeat: plan.repeat,
          })
        : row.fireAt !== plan.fireAt || row.repeat !== plan.repeat
          ? repo.update(row.id, { fireAt: plan.fireAt, repeat: plan.repeat })
          : row;
    items.push({ ...plan, id: stored.id, enabled: stored.enabled });
  }

  for (const stale of existing.values()) repo.remove(stale.id);
  return items;
}
