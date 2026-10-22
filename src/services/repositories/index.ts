import { getDatabase } from '../db/client';
import { createAccountRepository } from './accountRepository';
import { createBenefitRepository, createMilestoneRepository } from './benefitRepository';
import { createBundleRepository, createRenewalCheckRepository } from './bundleRepository';
import { createCardRepository } from './cardRepository';
import { createDocumentRepository } from './documentRepository';
import { createLoginRepository } from './loginRepository';
import { createProfileRepository } from './profileRepository';
import { createReminderRepository } from './reminderRepository';
import { createTagRepository } from './tagRepository';
import { createTidyRepository } from './tidyRepository';

export * from './accountRepository';
export * from './benefitRepository';
export * from './bundleRepository';
export * from './cardRepository';
export * from './documentRepository';
export * from './loginRepository';
export * from './profileRepository';
export * from './reminderRepository';
export { NotFoundError } from './shared';
export * from './tagRepository';
export * from './tidyRepository';

/** Repositories bound to the open vault database. Throws while locked. */
export function repositories() {
  const db = getDatabase();
  return {
    accounts: createAccountRepository(db),
    benefits: createBenefitRepository(db),
    milestones: createMilestoneRepository(db),
    bundles: createBundleRepository(db),
    renewalChecks: createRenewalCheckRepository(db),
    cards: createCardRepository(db),
    documents: createDocumentRepository(db),
    logins: createLoginRepository(db),
    profiles: createProfileRepository(db),
    reminders: createReminderRepository(db),
    tags: createTagRepository(db),
    tidy: createTidyRepository(db),
  };
}
