import { and, asc, eq, gte } from 'drizzle-orm';

import type { EntityType } from '../../interfaces/common';
import type { NewReminderInput, Reminder } from '../../interfaces/reminder';
import { reminders } from '../db/schema';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

export function createReminderRepository(db: AppDatabase) {
  function get(id: string): Reminder | null {
    return db.select().from(reminders).where(eq(reminders.id, id)).get() ?? null;
  }

  return {
    list(): Reminder[] {
      return db.select().from(reminders).orderBy(asc(reminders.fireAt)).all();
    },

    /** Enabled reminders firing at or after `fromIso`. */
    listUpcoming(fromIso: string): Reminder[] {
      return db
        .select()
        .from(reminders)
        .where(and(eq(reminders.enabled, true), gte(reminders.fireAt, fromIso)))
        .orderBy(asc(reminders.fireAt))
        .all();
    },

    listForEntity(entityType: EntityType, entityId: string): Reminder[] {
      return db
        .select()
        .from(reminders)
        .where(and(eq(reminders.entityType, entityType), eq(reminders.entityId, entityId)))
        .orderBy(asc(reminders.fireAt))
        .all();
    },

    get,

    create(input: NewReminderInput): Reminder {
      const timestamp = nowIso();
      const row: Reminder = {
        id: newId(),
        entityType: input.entityType,
        entityId: input.entityId,
        kind: input.kind,
        leadDays: input.leadDays,
        fireAt: input.fireAt,
        repeat: input.repeat ?? 'none',
        notificationId: null,
        enabled: input.enabled ?? true,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      db.insert(reminders).values(row).run();
      return row;
    },

    update(id: string, patch: Partial<Omit<Reminder, 'id' | 'createdAt' | 'updatedAt'>>): Reminder {
      db.update(reminders)
        .set({ ...definedOnly(patch), updatedAt: nowIso() })
        .where(eq(reminders.id, id))
        .run();
      const updated = get(id);
      if (!updated) throw new NotFoundError('Reminder', id);
      return updated;
    },

    remove(id: string): void {
      db.delete(reminders).where(eq(reminders.id, id)).run();
    },

    /** Returns removed reminders so their OS notifications can be cancelled. */
    removeForEntity(entityType: EntityType, entityId: string): Reminder[] {
      const existing = this.listForEntity(entityType, entityId);
      db.delete(reminders)
        .where(and(eq(reminders.entityType, entityType), eq(reminders.entityId, entityId)))
        .run();
      return existing;
    },
  };
}

export type ReminderRepository = ReturnType<typeof createReminderRepository>;
