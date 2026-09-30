import { and, asc, eq } from 'drizzle-orm';

import type { EntityType } from '../../interfaces/common';
import type { Tag } from '../../interfaces/tag';
import { entityTags, tags } from '../db/schema';
import type { AppDatabase } from '../db/types';
import { newId, nowIso } from './shared';

export function createTagRepository(db: AppDatabase) {
  return {
    list(): Tag[] {
      return db.select().from(tags).orderBy(asc(tags.name)).all();
    },

    /** Returns the existing tag when the name is already taken (case-insensitive trim). */
    create(name: string, color: string | null = null): Tag {
      const clean = name.trim();
      if (!clean) throw new Error('Tag name is required.');
      const existing = db.select().from(tags).where(eq(tags.name, clean)).get();
      if (existing) return existing;
      const row: Tag = { id: newId(), name: clean, color, createdAt: nowIso() };
      db.insert(tags).values(row).run();
      return row;
    },

    remove(id: string): void {
      db.delete(tags).where(eq(tags.id, id)).run();
    },

    attach(tagId: string, entityType: EntityType, entityId: string): void {
      db.insert(entityTags).values({ tagId, entityType, entityId }).onConflictDoNothing().run();
    },

    detach(tagId: string, entityType: EntityType, entityId: string): void {
      db.delete(entityTags)
        .where(
          and(
            eq(entityTags.tagId, tagId),
            eq(entityTags.entityType, entityType),
            eq(entityTags.entityId, entityId),
          ),
        )
        .run();
    },

    tagsFor(entityType: EntityType, entityId: string): Tag[] {
      return db
        .select({ id: tags.id, name: tags.name, color: tags.color, createdAt: tags.createdAt })
        .from(entityTags)
        .innerJoin(tags, eq(entityTags.tagId, tags.id))
        .where(and(eq(entityTags.entityType, entityType), eq(entityTags.entityId, entityId)))
        .orderBy(asc(tags.name))
        .all();
    },
  };
}

export type TagRepository = ReturnType<typeof createTagRepository>;
