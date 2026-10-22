import { and, asc, eq, inArray } from 'drizzle-orm';

import type {
  BundleUpdate,
  DocumentBundle,
  NewBundleInput,
  RenewalCheck,
} from '../../interfaces/bundle';
import { documentBundleItems, documentBundles, documents, renewalChecks } from '../db/schema';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

const MAX_NAME = 40;

function requireName(name: string): string {
  const value = name.trim();
  if (!value) throw new Error('Give the bundle a name.');
  if (value.length > MAX_NAME) throw new Error(`Keep the name under ${MAX_NAME} characters.`);
  return value;
}

/** Named sets of documents, shared together. */
export function createBundleRepository(db: AppDatabase) {
  function itemsOf(bundleIds: string[]): Map<string, string[]> {
    const byBundle = new Map<string, string[]>();
    if (bundleIds.length === 0) return byBundle;
    const rows = db
      .select()
      .from(documentBundleItems)
      .where(inArray(documentBundleItems.bundleId, bundleIds))
      .orderBy(asc(documentBundleItems.position))
      .all();
    for (const row of rows) {
      byBundle.set(row.bundleId, [...(byBundle.get(row.bundleId) ?? []), row.documentId]);
    }
    return byBundle;
  }

  function get(id: string): DocumentBundle {
    const row = db.select().from(documentBundles).where(eq(documentBundles.id, id)).get();
    if (!row) throw new NotFoundError('Bundle', id);
    return { ...row, documentIds: itemsOf([id]).get(id) ?? [] };
  }

  /** Keeps known documents only, once each, in the given order. */
  function setItems(bundleId: string, documentIds: string[]) {
    const unique = [...new Set(documentIds)];
    const known = new Set(
      unique.length === 0
        ? []
        : db
            .select({ id: documents.id })
            .from(documents)
            .where(inArray(documents.id, unique))
            .all()
            .map((row) => row.id),
    );
    db.delete(documentBundleItems).where(eq(documentBundleItems.bundleId, bundleId)).run();
    const rows = unique
      .filter((id) => known.has(id))
      .map((documentId, position) => ({ bundleId, documentId, position }));
    if (rows.length > 0) db.insert(documentBundleItems).values(rows).run();
  }

  return {
    list(): DocumentBundle[] {
      const rows = db.select().from(documentBundles).orderBy(asc(documentBundles.createdAt)).all();
      const items = itemsOf(rows.map((row) => row.id));
      return rows.map((row) => ({ ...row, documentIds: items.get(row.id) ?? [] }));
    },

    get,

    create(input: NewBundleInput): DocumentBundle {
      const timestamp = nowIso();
      const id = newId();
      db.transaction(() => {
        db.insert(documentBundles)
          .values({
            id,
            name: requireName(input.name),
            presetId: input.presetId ?? null,
            notes: input.notes?.trim() || null,
            createdAt: timestamp,
            updatedAt: timestamp,
          })
          .run();
        setItems(id, input.documentIds);
      });
      return get(id);
    },

    update(id: string, patch: BundleUpdate): DocumentBundle {
      get(id);
      const { name, notes, presetId, documentIds } = definedOnly(patch);
      db.transaction(() => {
        const changes: Partial<typeof documentBundles.$inferInsert> = { updatedAt: nowIso() };
        if (name !== undefined) changes.name = requireName(name);
        if (notes !== undefined) changes.notes = notes?.trim() || null;
        if (presetId !== undefined) changes.presetId = presetId;
        db.update(documentBundles).set(changes).where(eq(documentBundles.id, id)).run();
        if (documentIds !== undefined) setItems(id, documentIds);
      });
      return get(id);
    },

    remove(id: string): void {
      db.transaction(() => {
        db.delete(documentBundleItems).where(eq(documentBundleItems.bundleId, id)).run();
        db.delete(documentBundles).where(eq(documentBundles.id, id)).run();
      });
    },
  };
}

/** Renewal checklist progress per document. */
export function createRenewalCheckRepository(db: AppDatabase) {
  return {
    list(documentId?: string): RenewalCheck[] {
      const query = db.select().from(renewalChecks);
      return (documentId ? query.where(eq(renewalChecks.documentId, documentId)) : query).all();
    },

    set(documentId: string, itemId: string, done: boolean): void {
      const match = and(eq(renewalChecks.documentId, documentId), eq(renewalChecks.itemId, itemId));
      if (!done) {
        db.delete(renewalChecks).where(match).run();
        return;
      }
      db.insert(renewalChecks)
        .values({ documentId, itemId, doneAt: nowIso() })
        .onConflictDoNothing()
        .run();
    },

    clear(documentId: string): void {
      db.delete(renewalChecks).where(eq(renewalChecks.documentId, documentId)).run();
    },
  };
}

export type BundleRepository = ReturnType<typeof createBundleRepository>;
export type RenewalCheckRepository = ReturnType<typeof createRenewalCheckRepository>;
