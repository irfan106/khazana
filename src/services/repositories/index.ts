import { getDatabase } from '../db/client';
import { createAccountRepository } from './accountRepository';
import { createCardRepository } from './cardRepository';
import { createDocumentRepository } from './documentRepository';
import { createReminderRepository } from './reminderRepository';
import { createTagRepository } from './tagRepository';

export * from './accountRepository';
export * from './cardRepository';
export * from './documentRepository';
export * from './reminderRepository';
export { NotFoundError } from './shared';
export * from './tagRepository';

/** Repositories bound to the open vault database. Throws while locked. */
export function repositories() {
  const db = getDatabase();
  return {
    accounts: createAccountRepository(db),
    cards: createCardRepository(db),
    documents: createDocumentRepository(db),
    reminders: createReminderRepository(db),
    tags: createTagRepository(db),
  };
}
