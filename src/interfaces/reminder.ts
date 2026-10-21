import type { EntityId, EntityType, ISODateString, Timestamps } from './common';

export type ReminderKind = 'bill_due' | 'card_expiry' | 'doc_expiry' | 'milestone' | 'custom';
export type ReminderRepeat = 'none' | 'monthly';

export interface Reminder extends Timestamps {
  id: EntityId;
  entityType: EntityType;
  entityId: EntityId;
  kind: ReminderKind;
  leadDays: number;
  fireAt: ISODateString;
  repeat: ReminderRepeat;
  /** OS notification id, set once scheduled. */
  notificationId: string | null;
  enabled: boolean;
}

export interface NewReminderInput {
  entityType: EntityType;
  entityId: EntityId;
  kind: ReminderKind;
  leadDays: number;
  fireAt: ISODateString;
  repeat?: ReminderRepeat;
  enabled?: boolean;
}
