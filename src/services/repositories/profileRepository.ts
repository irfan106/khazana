import { asc, eq, inArray, max } from 'drizzle-orm';

import {
  ME_PROFILE_ID,
  type NewProfileInput,
  type Profile,
  type ProfileUpdate,
} from '../../interfaces/profile';
import { bankAccounts, cards, documents, logins, profiles } from '../db/schema';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

/** Badge colours handed out in turn to new people. */
export const PROFILE_COLORS = [
  '#E2725B',
  '#3FA796',
  '#9B6BDF',
  '#E0A030',
  '#4AA3DF',
  '#D9608A',
  '#6C9A3C',
  '#8A7B6B',
];

const MAX_NAME = 60;

export type ProfileEntity = 'card' | 'document' | 'account' | 'login';

/** One person's share of a "sort by name": an existing person or a new one, and their items. */
export interface SortGroup {
  profileId?: string;
  /** Creates this person when no profileId is given. */
  newName?: string;
  items: { entity: ProfileEntity; ids: string[] }[];
}

const TABLES = {
  card: cards,
  document: documents,
  account: bankAccounts,
  login: logins,
} as const;

function requireName(name: string): string {
  const value = name.trim().replace(/\s+/g, ' ');
  if (!value) throw new Error('Add a name.');
  if (value.length > MAX_NAME) throw new Error(`Keep the name under ${MAX_NAME} characters.`);
  return value;
}

/** The people whose things are kept here. "Me" can be renamed but never removed. */
export function createProfileRepository(db: AppDatabase) {
  function get(id: string): Profile {
    const row = db.select().from(profiles).where(eq(profiles.id, id)).get();
    if (!row) throw new NotFoundError('Profile', id);
    return row;
  }

  function ensureMe(): void {
    db.insert(profiles)
      .values({
        id: ME_PROFILE_ID,
        name: 'Me',
        relation: 'self',
        color: '#4F7CFF',
        sortOrder: 0,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      })
      .onConflictDoNothing()
      .run();
  }

  function create(input: NewProfileInput): Profile {
    ensureMe();
    const timestamp = nowIso();
    const top = db
      .select({ value: max(profiles.sortOrder) })
      .from(profiles)
      .get();
    const count = db.select({ id: profiles.id }).from(profiles).all().length;
    const id = newId();
    db.insert(profiles)
      .values({
        id,
        name: requireName(input.name),
        relation: input.relation === 'self' ? 'other' : input.relation,
        color: input.color ?? PROFILE_COLORS[(count - 1) % PROFILE_COLORS.length]!,
        sortOrder: (top?.value ?? 0) + 1,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    return get(id);
  }

  function assign(entity: ProfileEntity, ids: string[], profileId: string): void {
    if (ids.length === 0) return;
    get(profileId);
    const table = TABLES[entity];
    db.update(table).set({ profileId, updatedAt: nowIso() }).where(inArray(table.id, ids)).run();
  }

  return {
    /** "Me" first, then everyone in the order they were added. */
    list(): Profile[] {
      ensureMe();
      return db.select().from(profiles).orderBy(asc(profiles.sortOrder)).all();
    },

    get,

    create,

    update(id: string, patch: ProfileUpdate): Profile {
      const current = get(id);
      const { name, relation, color } = definedOnly(patch);
      const changes: Partial<typeof profiles.$inferInsert> = { updatedAt: nowIso() };
      if (name !== undefined) changes.name = requireName(name);
      // "Me" stays "self"; nobody else can become "self".
      if (relation !== undefined && current.id !== ME_PROFILE_ID) {
        changes.relation = relation === 'self' ? 'other' : relation;
      }
      if (color !== undefined) changes.color = color;
      db.update(profiles).set(changes).where(eq(profiles.id, id)).run();
      return get(id);
    },

    /** Removes a person; their cards, documents, accounts and logins move to "Me". */
    remove(id: string): void {
      if (id === ME_PROFILE_ID) throw new Error("Your own profile can't be removed.");
      get(id);
      db.transaction((tx) => {
        for (const table of Object.values(TABLES)) {
          tx.update(table).set({ profileId: ME_PROFILE_ID }).where(eq(table.profileId, id)).run();
        }
        tx.delete(profiles).where(eq(profiles.id, id)).run();
      });
    },

    /** Gives items to a person in one go. */
    assign,

    /**
     * Creates the new people and moves everyone's items in one transaction:
     * if anything fails, nothing changes. Returns how many items moved.
     */
    sort(groups: SortGroup[]): number {
      let moved = 0;
      db.transaction(() => {
        for (const group of groups) {
          const profileId =
            group.profileId ?? create({ name: group.newName ?? '', relation: 'other' }).id;
          for (const { entity, ids } of group.items) {
            assign(entity, ids, profileId);
            moved += ids.length;
          }
        }
      });
      return moved;
    },
  };
}

export type ProfileRepository = ReturnType<typeof createProfileRepository>;
