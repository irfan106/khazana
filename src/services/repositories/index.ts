import { getDatabase } from '../db/client';
import { createCardRepository } from './cardRepository';
import { createDocumentRepository } from './documentRepository';
import { createReminderRepository } from './reminderRepository';
import { createTagRepository } from './tagRepository';

export * from './cardRepository';
export * from './documentRepository';
export * from './reminderRepository';
export { NotFoundError } from './shared';
export * from './tagRepository';

/** Repositories bound to the open vault database. Throws while locked. */
export function repositories() {
  const db = getDatabase();
  return {
    cards: createCardRepository(db),
    documents: createDocumentRepository(db),
    reminders: createReminderRepository(db),
    tags: createTagRepository(db),
  };
}
