import { eq, ne } from 'drizzle-orm';
import { z } from 'zod';

import { ME_PROFILE_ID } from '../../interfaces/profile';

import {
  bankAccounts,
  cardBenefits,
  cardMilestones,
  cards,
  documentBundleItems,
  documentBundles,
  documentFiles,
  documents,
  entityTags,
  logins,
  profiles,
  reminders,
  renewalChecks,
  tags,
  tidyDismissals,
} from '../db/schema';
import { wipeBytes } from '../crypto';
import type { AppDatabase } from '../db/types';
import { BackupError } from './format';

/** Bump when the bundle shape changes; `parseBundle` must keep reading older versions. */
export const BUNDLE_SCHEMA_VERSION = 7;

// v2: bank accounts, card PIN + linked account. v3: logins. v4: benefits, spend
// targets, card renewal month + helpline. v5: document bundles, renewal checks.
// v6: ignored tidy-up suggestions. v7: family profiles, owner on every item.

const iso = z.string().min(1);
const nullableText = z.string().nullable();

const cardSchema = z.object({
  id: z.string().min(1),
  nickname: z.string(),
  issuer: z.string(),
  network: z.enum([
    'visa',
    'mastercard',
    'rupay',
    'amex',
    'discover',
    'diners',
    'jcb',
    'maestro',
    'other',
  ]),
  kind: z.enum(['credit', 'debit', 'prepaid', 'forex']),
  holderName: z.string(),
  pan: z.string().regex(/^\d{12,19}$/),
  last4: z.string(),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int(),
  cvv: nullableText,
  pin: nullableText.default(null),
  accountId: nullableText.default(null),
  renewalMonth: z.number().int().min(1).max(12).nullable().default(null),
  helpline: nullableText.default(null),
  currency: z.string(),
  creditLimit: z.number().int().nullable(),
  outstanding: z.number().int().nullable(),
  statementDay: z.number().int().nullable(),
  dueDay: z.number().int().nullable(),
  themeId: z.string(),
  isFrozen: z.boolean(),
  isFavorite: z.boolean(),
  /** Older backups have no owners: everything was the phone owner's. */
  profileId: z.string().min(1).default('me'),
  sortOrder: z.number(),
  notes: nullableText,
  createdAt: iso,
  updatedAt: iso,
  archivedAt: nullableText,
});

const accountSchema = z.object({
  id: z.string().min(1),
  bank: z.string(),
  nickname: z.string(),
  holderName: z.string(),
  accountType: z.enum(['savings', 'current', 'salary', 'nre', 'nro', 'other']),
  accountNumber: z.string().regex(/^\d{6,20}$/),
  last4: z.string(),
  ifsc: nullableText,
  branch: nullableText,
  upiId: nullableText,
  customerId: nullableText,
  netBankingId: nullableText,
  mpin: nullableText,
  upiPin: nullableText,
  isFavorite: z.boolean(),
  /** Older backups have no owners: everything was the phone owner's. */
  profileId: z.string().min(1).default('me'),
  sortOrder: z.number(),
  notes: nullableText,
  createdAt: iso,
  updatedAt: iso,
  archivedAt: nullableText,
});

const loginSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  url: nullableText,
  username: nullableText,
  password: z.string().min(1),
  category: z.enum(['banking', 'email', 'social', 'shopping', 'work', 'other']),
  notes: nullableText,
  passwordChangedAt: iso,
  isFavorite: z.boolean(),
  /** Older backups have no owners: everything was the phone owner's. */
  profileId: z.string().min(1).default('me'),
  sortOrder: z.number(),
  createdAt: iso,
  updatedAt: iso,
  archivedAt: nullableText,
});

const benefitSchema = z.object({
  id: z.string().min(1),
  cardId: z.string().min(1),
  category: z.enum([
    'online',
    'dining',
    'travel',
    'fuel',
    'groceries',
    'entertainment',
    'utilities',
    'upi',
    'lounge',
    'other',
  ]),
  merchant: nullableText,
  rewardRate: z.number().min(0).max(100).nullable(),
  description: z.string().min(1),
  createdAt: iso,
  updatedAt: iso,
});

const milestoneSchema = z.object({
  id: z.string().min(1),
  cardId: z.string().min(1),
  title: z.string().min(1),
  target: z.number().int().positive(),
  spent: z.number().int().nonnegative(),
  periodStart: iso,
  createdAt: iso,
  updatedAt: iso,
});

const docBundleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  presetId: nullableText,
  notes: nullableText,
  createdAt: iso,
  updatedAt: iso,
});

const docBundleItemSchema = z.object({
  bundleId: z.string().min(1),
  documentId: z.string().min(1),
  position: z.number().int().nonnegative(),
});

const renewalCheckSchema = z.object({
  documentId: z.string().min(1),
  itemId: z.string().min(1),
  doneAt: iso,
});

const profileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  relation: z.enum(['self', 'spouse', 'parent', 'child', 'sibling', 'other']),
  color: z.string().min(1),
  sortOrder: z.number(),
  createdAt: iso,
  updatedAt: iso,
});

const tidyDismissalSchema = z.object({
  key: z.string().min(1).max(4000),
  dismissedAt: iso,
});

const documentSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    'aadhaar',
    'pan',
    'passport',
    'driving_licence',
    'voter_id',
    'vehicle_rc',
    'insurance',
    'custom',
  ]),
  title: z.string(),
  number: nullableText,
  holderName: nullableText,
  issuedOn: nullableText,
  expiresOn: nullableText,
  issuer: nullableText,
  fields: z.string(),
  isFavorite: z.boolean(),
  /** Older backups have no owners: everything was the phone owner's. */
  profileId: z.string().min(1).default('me'),
  sortOrder: z.number(),
  notes: nullableText,
  createdAt: iso,
  updatedAt: iso,
  archivedAt: nullableText,
});

const fileMetaSchema = z.object({
  id: z.string().regex(/^[0-9a-f-]{36}$/i),
  documentId: z.string().min(1),
  role: z.enum(['front', 'back', 'page', 'pdf']),
  mime: z.string(),
  size: z.number().int().nonnegative(),
  position: z.number().int(),
  hasThumbnail: z.boolean(),
  createdAt: iso,
});

const fileSchema = fileMetaSchema.extend({
  /** Base64 plaintext — a v1 bundle is encrypted as a whole. */
  data: z.string(),
  thumb: z.string().nullable(),
});

const reminderSchema = z.object({
  id: z.string().min(1),
  entityType: z.enum(['card', 'document']),
  entityId: z.string().min(1),
  kind: z.enum(['bill_due', 'card_expiry', 'doc_expiry', 'milestone', 'custom']),
  leadDays: z.number().int(),
  fireAt: iso,
  repeat: z.enum(['none', 'monthly']),
  enabled: z.boolean(),
  createdAt: iso,
  updatedAt: iso,
});

const tagSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  color: nullableText,
  createdAt: iso,
});

const entityTagSchema = z.object({
  tagId: z.string().min(1),
  entityType: z.enum(['card', 'document']),
  entityId: z.string().min(1),
});

export const bundleSchema = z.object({
  schemaVersion: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
    z.literal(BUNDLE_SCHEMA_VERSION),
  ]),
  exportedAt: iso,
  accounts: z.array(accountSchema).default([]),
  logins: z.array(loginSchema).default([]),
  benefits: z.array(benefitSchema).default([]),
  milestones: z.array(milestoneSchema).default([]),
  docBundles: z.array(docBundleSchema).default([]),
  docBundleItems: z.array(docBundleItemSchema).default([]),
  renewalChecks: z.array(renewalCheckSchema).default([]),
  tidyDismissals: z.array(tidyDismissalSchema).default([]),
  profiles: z.array(profileSchema).default([]),
  cards: z.array(cardSchema),
  documents: z.array(documentSchema),
  files: z.array(fileSchema),
  reminders: z.array(reminderSchema),
  tags: z.array(tagSchema),
  entityTags: z.array(entityTagSchema),
});

/** A streamed (v2) backup's manifest: every record, and only metadata for the files. */
export const manifestSchema = bundleSchema.extend({
  schemaVersion: z.literal(BUNDLE_SCHEMA_VERSION),
  files: z.array(fileMetaSchema),
});

export type BackupBundle = z.infer<typeof bundleSchema>;
export type BundleFile = BackupBundle['files'][number];
export type BundleManifest = z.infer<typeof manifestSchema>;
export type BundleFileMeta = BundleManifest['files'][number];

/** Anything restorable: a whole v1 bundle, or a v2 manifest. */
type RestorableBundle<F extends BundleFileMeta> = Omit<
  BundleManifest,
  'files' | 'schemaVersion'
> & {
  files: F[];
};

export interface BundleCounts {
  accounts: number;
  logins: number;
  cards: number;
  documents: number;
  files: number;
}

export const countBundle = (bundle: RestorableBundle<BundleFileMeta>): BundleCounts => ({
  accounts: bundle.accounts.length,
  logins: bundle.logins.length,
  cards: bundle.cards.length,
  documents: bundle.documents.length,
  files: bundle.files.length,
});

/**
 * File blobs live outside the database; the caller supplies how to read and write them.
 * Restores write through a staging area so the database stays the source of truth:
 * blobs are staged while the transaction runs and only go live once it has committed.
 */
export interface BundleFileIO {
  read(id: string, variant: 'original' | 'thumb'): Promise<string>;
  /** Starts a fresh staging area; `sweep` (replace) also drops blobs no row names. */
  begin(sweep: boolean): void;
  /** Seals a blob into the staging area. Throwing rolls the whole restore back. */
  stage(file: BundleFile): void;
  /** Same, from plaintext bytes (streamed restore). */
  stageBytes(id: string, data: Uint8Array, thumb: Uint8Array | null): void;
  /** Drops everything staged (the restore didn't commit). */
  discard(): void;
  /** Moves staged blobs named in `liveIds` into the vault (see `settleStagedFiles`). */
  settle(liveIds: ReadonlySet<string>): void;
}

/** Every file id the database knows about — what the vault's blobs should match. */
export function liveFileIds(db: AppDatabase): Set<string> {
  return new Set(
    db
      .select({ id: documentFiles.id })
      .from(documentFiles)
      .all()
      .map((row) => row.id),
  );
}

/** A v1-style bundle with every file inline (tests and the in-memory path). */
export async function collectBundle(
  db: AppDatabase,
  io: Pick<BundleFileIO, 'read'>,
  now = new Date(),
): Promise<BackupBundle> {
  const manifest = collectManifest(db, now);
  const files: BundleFile[] = [];
  for (const row of manifest.files) {
    files.push({
      ...row,
      data: await io.read(row.id, 'original'),
      thumb: row.hasThumbnail ? await io.read(row.id, 'thumb') : null,
    });
  }
  return { ...manifest, files };
}

/** Every record, and the files' metadata only: their contents are streamed separately. */
export function collectManifest(db: AppDatabase, now = new Date()): BundleManifest {
  return {
    schemaVersion: BUNDLE_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    accounts: db.select().from(bankAccounts).all(),
    logins: db.select().from(logins).all(),
    benefits: db.select().from(cardBenefits).all(),
    milestones: db.select().from(cardMilestones).all(),
    docBundles: db.select().from(documentBundles).all(),
    docBundleItems: db.select().from(documentBundleItems).all(),
    renewalChecks: db.select().from(renewalChecks).all(),
    tidyDismissals: db.select().from(tidyDismissals).all(),
    profiles: db.select().from(profiles).all(),
    cards: db.select().from(cards).all(),
    documents: db.select().from(documents).all(),
    files: db.select().from(documentFiles).all(),
    // OS notification ids are device-local; the scheduler re-creates them.
    reminders: db
      .select()
      .from(reminders)
      .all()
      .map(({ notificationId: _id, ...rest }) => rest),
    tags: db.select().from(tags).all(),
    entityTags: db.select().from(entityTags).all(),
  };
}

// Every file must belong to a document in the same bundle, once.
function filesBelong(bundle: RestorableBundle<BundleFileMeta>): boolean {
  const documentIds = new Set(bundle.documents.map((doc) => doc.id));
  const fileIds = new Set(bundle.files.map((file) => file.id));
  return (
    fileIds.size === bundle.files.length &&
    bundle.files.every((file) => documentIds.has(file.documentId))
  );
}

export function parseBundle(payload: unknown): BackupBundle | null {
  const result = bundleSchema.safeParse(payload);
  if (!result.success || !filesBelong(result.data)) return null;
  return result.data;
}

export function parseManifest(payload: unknown): BundleManifest | null {
  const result = manifestSchema.safeParse(payload);
  if (!result.success || !filesBelong(result.data)) return null;
  return result.data;
}

export type ImportMode = 'merge' | 'replace';

/**
 * Merge: adds records whose id isn't already in the vault (existing ones win).
 * Replace: empties the vault first.
 *
 * Crash-safe: rows go in one transaction and the new blobs are staged inside it, so any
 * failure before the commit (disk full, a bad file) leaves the old vault untouched. Old
 * blobs are only removed after the commit, when the staged ones are moved in.
 * Throws BackupError('files-pending') if that last step fails: the restore did happen,
 * and the next unlock finishes moving the files.
 */
export function applyBundle(
  db: AppDatabase,
  bundle: BackupBundle,
  mode: ImportMode,
  io: Omit<BundleFileIO, 'read' | 'stageBytes'>,
): BundleCounts {
  const added: BundleCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };

  io.begin(mode === 'replace');
  try {
    importRows(db, bundle, mode, (file) => io.stage(file), added);
  } catch (error) {
    io.discard();
    throw error;
  }
  settle(db, io);
  return added;
}

function settle(db: AppDatabase, io: Pick<BundleFileIO, 'settle'>): void {
  try {
    io.settle(liveFileIds(db));
  } catch {
    throw new BackupError('files-pending');
  }
}

/** A streamed backup's file contents, read in manifest order. */
export interface StreamedFiles {
  /** Plaintext of `file` (and its thumbnail), the next file in the stream. */
  next(file: BundleFileMeta): { data: Uint8Array; thumb: Uint8Array | null };
  /** Reads past `file` (one this restore doesn't need). */
  skip(file: BundleFileMeta): void;
  /** Checks the stream ends right here: nothing cut off, nothing extra. */
  finish(): void;
}

/** The files a restore will add: the same rule `importRows` applies. */
function filesToImport(db: AppDatabase, manifest: BundleManifest, mode: ImportMode): Set<string> {
  if (mode === 'replace') return new Set(manifest.files.map((file) => file.id));
  const ids = (rows: { id: string }[]) => new Set(rows.map((row) => row.id));
  const documentIds = ids(db.select({ id: documents.id }).from(documents).all());
  const fileIds = ids(db.select({ id: documentFiles.id }).from(documentFiles).all());
  return new Set(
    manifest.files
      .filter((file) => !fileIds.has(file.id) && !documentIds.has(file.documentId))
      .map((file) => file.id),
  );
}

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Restores a streamed (v2) backup, one file in memory at a time. Same rules and the
 * same crash safety as `applyBundle`; the files are staged first, while the stream is
 * read, so a cut-off or tampered file fails before any record changes.
 */
export async function applyStreamedBundle(
  db: AppDatabase,
  manifest: BundleManifest,
  mode: ImportMode,
  io: Omit<BundleFileIO, 'read' | 'stage'>,
  files: StreamedFiles,
  onProgress?: (done: number, total: number) => void,
): Promise<BundleCounts> {
  const added: BundleCounts = { accounts: 0, logins: 0, cards: 0, documents: 0, files: 0 };
  const wanted = filesToImport(db, manifest, mode);

  io.begin(mode === 'replace');
  try {
    let done = 0;
    for (const file of manifest.files) {
      if (wanted.has(file.id)) {
        const { data, thumb } = files.next(file);
        try {
          io.stageBytes(file.id, data, thumb);
        } finally {
          wipeBytes(data);
          if (thumb) wipeBytes(thumb);
        }
      } else {
        files.skip(file);
      }
      onProgress?.(++done, manifest.files.length);
      await yieldToUi();
    }
    files.finish();
    importRows(
      db,
      manifest,
      mode,
      (file) => {
        if (!wanted.has(file.id)) throw new Error('A file was not staged.');
      },
      added,
    );
  } catch (error) {
    io.discard();
    throw error;
  }
  settle(db, io);
  return added;
}

const fileRow = (file: BundleFileMeta): BundleFileMeta => ({
  id: file.id,
  documentId: file.documentId,
  role: file.role,
  mime: file.mime,
  size: file.size,
  position: file.position,
  hasThumbnail: file.hasThumbnail,
  createdAt: file.createdAt,
});

function importRows<F extends BundleFileMeta>(
  db: AppDatabase,
  bundle: RestorableBundle<F>,
  mode: ImportMode,
  onFile: (file: F) => void,
  added: BundleCounts,
): void {
  db.transaction((tx) => {
    if (mode === 'replace') {
      tx.delete(entityTags).run();
      tx.delete(tags).run();
      tx.delete(reminders).run();
      tx.delete(documentFiles).run();
      tx.delete(documents).run();
      tx.delete(cards).run();
      tx.delete(bankAccounts).run();
      tx.delete(logins).run();
      tx.delete(cardBenefits).run();
      tx.delete(cardMilestones).run();
      tx.delete(documentBundleItems).run();
      tx.delete(documentBundles).run();
      tx.delete(renewalChecks).run();
      tx.delete(tidyDismissals).run();
      // "Me" survives a replace; the backup's own "Me" (if any) overwrites it below.
      tx.delete(profiles).where(ne(profiles.id, ME_PROFILE_ID)).run();
    }

    // People first, so items can keep their owner. Unknown owners fall back to "Me".
    const profileIds = new Set(
      tx
        .select({ id: profiles.id })
        .from(profiles)
        .all()
        .map((row) => row.id),
    );
    for (const profile of bundle.profiles) {
      if (profile.id === ME_PROFILE_ID) {
        if (mode === 'replace') {
          tx.update(profiles)
            .set({ name: profile.name, color: profile.color, updatedAt: profile.updatedAt })
            .where(eq(profiles.id, ME_PROFILE_ID))
            .run();
        }
        continue;
      }
      if (profileIds.has(profile.id)) continue;
      tx.insert(profiles).values(profile).run();
      profileIds.add(profile.id);
    }
    profileIds.add(ME_PROFILE_ID);
    const owner = (profileId: string) => (profileIds.has(profileId) ? profileId : ME_PROFILE_ID);

    const existing = (rows: { id: string }[]) => new Set(rows.map((row) => row.id));
    const accountIds = existing(tx.select({ id: bankAccounts.id }).from(bankAccounts).all());
    const benefitIds = existing(tx.select({ id: cardBenefits.id }).from(cardBenefits).all());
    const milestoneIds = existing(tx.select({ id: cardMilestones.id }).from(cardMilestones).all());
    const loginIds = existing(tx.select({ id: logins.id }).from(logins).all());
    const cardIds = existing(tx.select({ id: cards.id }).from(cards).all());
    const documentIds = existing(tx.select({ id: documents.id }).from(documents).all());
    const fileIds = existing(tx.select({ id: documentFiles.id }).from(documentFiles).all());
    const reminderIds = existing(tx.select({ id: reminders.id }).from(reminders).all());
    const tagRows = tx.select().from(tags).all();
    const tagIds = new Set(tagRows.map((tag) => tag.id));
    const tagNames = new Set(tagRows.map((tag) => tag.name));

    for (const account of bundle.accounts) {
      if (accountIds.has(account.id)) continue;
      tx.insert(bankAccounts)
        .values({ ...account, profileId: owner(account.profileId) })
        .run();
      accountIds.add(account.id);
      added.accounts += 1;
    }

    for (const login of bundle.logins) {
      if (loginIds.has(login.id)) continue;
      tx.insert(logins)
        .values({ ...login, profileId: owner(login.profileId) })
        .run();
      added.logins += 1;
    }

    for (const card of bundle.cards) {
      if (cardIds.has(card.id)) continue;
      // A link to an account that isn't in this vault is dropped.
      const accountId = card.accountId && accountIds.has(card.accountId) ? card.accountId : null;
      tx.insert(cards)
        .values({ ...card, accountId, profileId: owner(card.profileId) })
        .run();
      added.cards += 1;
    }

    // Perks and targets only join cards that exist after this import.
    const allCardIds = new Set([...cardIds, ...bundle.cards.map((card) => card.id)]);
    for (const benefit of bundle.benefits) {
      if (benefitIds.has(benefit.id) || !allCardIds.has(benefit.cardId)) continue;
      tx.insert(cardBenefits).values(benefit).run();
    }
    for (const milestone of bundle.milestones) {
      if (milestoneIds.has(milestone.id) || !allCardIds.has(milestone.cardId)) continue;
      tx.insert(cardMilestones).values(milestone).run();
    }

    const newDocumentIds = new Set<string>();
    for (const document of bundle.documents) {
      if (documentIds.has(document.id)) continue;
      tx.insert(documents)
        .values({ ...document, profileId: owner(document.profileId) })
        .run();
      newDocumentIds.add(document.id);
      added.documents += 1;
    }

    // Bundles keep only documents that exist after this import.
    const allDocumentIds = new Set([...documentIds, ...newDocumentIds]);
    const docBundleIds = existing(
      tx.select({ id: documentBundles.id }).from(documentBundles).all(),
    );
    const newBundleIds = new Set<string>();
    for (const docBundle of bundle.docBundles) {
      if (docBundleIds.has(docBundle.id)) continue;
      tx.insert(documentBundles).values(docBundle).run();
      newBundleIds.add(docBundle.id);
    }
    for (const item of bundle.docBundleItems) {
      if (!newBundleIds.has(item.bundleId) || !allDocumentIds.has(item.documentId)) continue;
      tx.insert(documentBundleItems).values(item).onConflictDoNothing().run();
    }
    for (const check of bundle.renewalChecks) {
      if (!newDocumentIds.has(check.documentId)) continue;
      tx.insert(renewalChecks).values(check).onConflictDoNothing().run();
    }

    // Keys only name ids; ones for items not in this vault are harmless.
    for (const dismissal of bundle.tidyDismissals) {
      tx.insert(tidyDismissals).values(dismissal).onConflictDoNothing().run();
    }

    for (const file of bundle.files) {
      // Files only join documents imported in this run, never an existing one.
      if (fileIds.has(file.id) || !newDocumentIds.has(file.documentId)) continue;
      tx.insert(documentFiles).values(fileRow(file)).run();
      onFile(file);
      added.files += 1;
    }

    const knownEntities = new Set([
      ...cardIds,
      ...documentIds,
      ...bundle.cards.map((card) => card.id),
      ...newDocumentIds,
    ]);
    for (const reminder of bundle.reminders) {
      if (reminderIds.has(reminder.id) || !knownEntities.has(reminder.entityId)) continue;
      tx.insert(reminders)
        .values({ ...reminder, notificationId: null })
        .run();
    }

    for (const tag of bundle.tags) {
      if (tagIds.has(tag.id) || tagNames.has(tag.name)) continue;
      tx.insert(tags).values(tag).run();
      tagIds.add(tag.id);
    }
    for (const link of bundle.entityTags) {
      if (!tagIds.has(link.tagId) || !knownEntities.has(link.entityId)) continue;
      tx.insert(entityTags).values(link).onConflictDoNothing().run();
    }
  });
}
