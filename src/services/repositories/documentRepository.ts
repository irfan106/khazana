import { and, asc, count, eq, isNotNull, isNull, lte, max } from 'drizzle-orm';

import type {
  DocumentFields,
  DocumentFile,
  DocumentRecord,
  DocumentUpdate,
  NewDocumentFileInput,
  NewDocumentInput,
} from '../../interfaces/document';
import {
  documentBundleItems,
  documentFiles,
  documents,
  type DocumentRow,
  entityTags,
  reminders,
  renewalChecks,
} from '../db/schema';
import { ME_PROFILE_ID } from '../../interfaces/profile';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

function parseFields(json: string): DocumentFields {
  try {
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as DocumentFields) : {};
  } catch {
    return {};
  }
}

function toRecord(row: DocumentRow): DocumentRecord {
  const { archivedAt: _archived, fields, ...rest } = row;
  return { ...rest, fields: parseFields(fields) };
}

export function createDocumentRepository(db: AppDatabase) {
  const active = isNull(documents.archivedAt);

  function get(id: string): DocumentRecord | null {
    const row = db
      .select()
      .from(documents)
      .where(and(eq(documents.id, id), active))
      .get();
    return row ? toRecord(row) : null;
  }

  function require(id: string): DocumentRecord {
    const record = get(id);
    if (!record) throw new NotFoundError('Document', id);
    return record;
  }

  return {
    list(): DocumentRecord[] {
      return db
        .select()
        .from(documents)
        .where(active)
        .orderBy(asc(documents.sortOrder))
        .all()
        .map(toRecord);
    },

    get,

    /** Documents with an expiry on or before `isoDate` (inclusive). */
    listExpiringBefore(isoDate: string): DocumentRecord[] {
      return db
        .select()
        .from(documents)
        .where(and(active, isNotNull(documents.expiresOn), lte(documents.expiresOn, isoDate)))
        .orderBy(asc(documents.expiresOn))
        .all()
        .map(toRecord);
    },

    create(input: NewDocumentInput): DocumentRecord {
      const timestamp = nowIso();
      const top = db
        .select({ value: max(documents.sortOrder) })
        .from(documents)
        .get();
      const id = newId();

      db.insert(documents)
        .values({
          id,
          type: input.type,
          title: input.title.trim(),
          number: input.number?.trim() || null,
          holderName: input.holderName?.trim() || null,
          issuedOn: input.issuedOn ?? null,
          expiresOn: input.expiresOn ?? null,
          issuer: input.issuer?.trim() || null,
          fields: JSON.stringify(input.fields ?? {}),
          isFavorite: input.isFavorite ?? false,
          profileId: input.profileId ?? ME_PROFILE_ID,
          sortOrder: (top?.value ?? 0) + 1,
          notes: input.notes ?? null,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();

      return require(id);
    },

    update(id: string, patch: DocumentUpdate): DocumentRecord {
      const before = require(id);
      const { fields, ...rest } = definedOnly(patch);
      db.transaction((tx) => {
        tx.update(documents)
          .set({
            ...rest,
            ...(fields !== undefined && { fields: JSON.stringify(fields) }),
            updatedAt: nowIso(),
          })
          .where(eq(documents.id, id))
          .run();
        // A new expiry means it was renewed: the checklist starts over next time.
        if (patch.expiresOn !== undefined && patch.expiresOn !== before.expiresOn) {
          tx.delete(renewalChecks).where(eq(renewalChecks.documentId, id)).run();
        }
      });
      return require(id);
    },

    move(id: string, sortOrder: number): void {
      db.update(documents)
        .set({ sortOrder, updatedAt: nowIso() })
        .where(eq(documents.id, id))
        .run();
    },

    /**
     * Deletes the document, its file metadata, reminders, tag links, bundle places
     * and renewal checks.
     * Returns the file ids so the caller can delete the encrypted blobs.
     */
    remove(id: string): string[] {
      return db.transaction((tx) => {
        const fileIds = tx
          .select({ id: documentFiles.id })
          .from(documentFiles)
          .where(eq(documentFiles.documentId, id))
          .all()
          .map((row) => row.id);
        tx.delete(reminders)
          .where(and(eq(reminders.entityType, 'document'), eq(reminders.entityId, id)))
          .run();
        tx.delete(entityTags)
          .where(and(eq(entityTags.entityType, 'document'), eq(entityTags.entityId, id)))
          .run();
        tx.delete(documentBundleItems).where(eq(documentBundleItems.documentId, id)).run();
        tx.delete(renewalChecks).where(eq(renewalChecks.documentId, id)).run();
        tx.delete(documentFiles).where(eq(documentFiles.documentId, id)).run();
        tx.delete(documents).where(eq(documents.id, id)).run();
        return fileIds;
      });
    },

    files: {
      list(documentId: string): DocumentFile[] {
        return db
          .select()
          .from(documentFiles)
          .where(eq(documentFiles.documentId, documentId))
          .orderBy(asc(documentFiles.position))
          .all();
      },

      add(input: NewDocumentFileInput): DocumentFile {
        require(input.documentId);
        const existing = db
          .select({ value: count() })
          .from(documentFiles)
          .where(eq(documentFiles.documentId, input.documentId))
          .get();
        const row = {
          id: input.id,
          documentId: input.documentId,
          role: input.role,
          mime: input.mime,
          size: input.size,
          position: existing?.value ?? 0,
          hasThumbnail: input.hasThumbnail ?? false,
          createdAt: nowIso(),
        };
        db.insert(documentFiles).values(row).run();
        return row;
      },

      /** First file of every document (its grid thumbnail), in one query. */
      covers(): Record<string, DocumentFile> {
        const rows = db
          .select()
          .from(documentFiles)
          .orderBy(asc(documentFiles.documentId), asc(documentFiles.position))
          .all();
        const covers: Record<string, DocumentFile> = {};
        for (const row of rows) covers[row.documentId] ??= row;
        return covers;
      },

      remove(fileId: string): void {
        db.delete(documentFiles).where(eq(documentFiles.id, fileId)).run();
      },
    },
  };
}

export type DocumentRepository = ReturnType<typeof createDocumentRepository>;
