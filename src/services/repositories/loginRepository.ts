import { and, asc, eq, isNull, max, sql } from 'drizzle-orm';

import type {
  LoginHealth,
  LoginSecret,
  LoginSummary,
  LoginUpdate,
  NewLoginInput,
} from '../../interfaces/login';
import { passwordStrength } from '../../utils/passwords';
import { logins } from '../db/schema';
import { ME_PROFILE_ID } from '../../interfaces/profile';
import type { AppDatabase } from '../db/types';
import { definedOnly, newId, NotFoundError, nowIso } from './shared';

/** Columns safe for lists — never the password or notes. */
const summaryColumns = {
  id: logins.id,
  title: logins.title,
  url: logins.url,
  username: logins.username,
  category: logins.category,
  hasNotes: sql<number>`(${logins.notes} IS NOT NULL)`,
  passwordChangedAt: logins.passwordChangedAt,
  isFavorite: logins.isFavorite,
  profileId: logins.profileId,
  sortOrder: logins.sortOrder,
  createdAt: logins.createdAt,
  updatedAt: logins.updatedAt,
};

type SummaryRow = Omit<LoginSummary, 'hasNotes'> & { hasNotes: number | boolean };

const toSummary = (row: SummaryRow): LoginSummary => ({ ...row, hasNotes: Boolean(row.hasNotes) });

const textOrNull = (value: string | null | undefined) => value?.trim() || null;

function requirePassword(password: string): string {
  if (!password) throw new Error('Password is required.');
  if (password.length > 256) throw new Error('Password is too long.');
  return password;
}

export function createLoginRepository(db: AppDatabase) {
  const active = isNull(logins.archivedAt);

  function get(id: string): LoginSummary | null {
    const row = db
      .select(summaryColumns)
      .from(logins)
      .where(and(eq(logins.id, id), active))
      .get();
    return row ? toSummary(row) : null;
  }

  function require(id: string): LoginSummary {
    const login = get(id);
    if (!login) throw new NotFoundError('Login', id);
    return login;
  }

  /** Password + notes. Call only after a fresh biometric check. */
  function getSecret(id: string): LoginSecret {
    const row = db
      .select({ password: logins.password, notes: logins.notes })
      .from(logins)
      .where(and(eq(logins.id, id), active))
      .get();
    if (!row) throw new NotFoundError('Login', id);
    return row;
  }

  return {
    list(): LoginSummary[] {
      return db
        .select(summaryColumns)
        .from(logins)
        .where(active)
        .orderBy(asc(logins.sortOrder))
        .all()
        .map(toSummary);
    },

    get,

    getSecret,

    /** Weak / reused flags per login, worked out here so passwords never reach the UI. */
    health(): Record<string, LoginHealth> {
      const rows = db
        .select({ id: logins.id, password: logins.password })
        .from(logins)
        .where(active)
        .all();
      const uses = new Map<string, number>();
      for (const { password } of rows) uses.set(password, (uses.get(password) ?? 0) + 1);
      return Object.fromEntries(
        rows.map(({ id, password }) => [
          id,
          { weak: passwordStrength(password) <= 1, reused: (uses.get(password) ?? 0) > 1 },
        ]),
      );
    },

    create(input: NewLoginInput): LoginSummary {
      const title = input.title.trim();
      if (!title) throw new Error('Name is required.');
      const timestamp = nowIso();
      const top = db
        .select({ value: max(logins.sortOrder) })
        .from(logins)
        .get();
      const id = newId();

      db.insert(logins)
        .values({
          id,
          title,
          url: textOrNull(input.url),
          username: textOrNull(input.username),
          password: requirePassword(input.password),
          category: input.category,
          notes: textOrNull(input.notes),
          passwordChangedAt: timestamp,
          isFavorite: input.isFavorite ?? false,
          profileId: input.profileId ?? ME_PROFILE_ID,
          sortOrder: (top?.value ?? 0) + 1,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();

      return require(id);
    },

    update(id: string, patch: LoginUpdate): LoginSummary {
      require(id);
      const { title, url, username, password, notes, category, isFavorite } = definedOnly(patch);
      const timestamp = nowIso();
      const changes: Partial<typeof logins.$inferInsert> = { updatedAt: timestamp };

      if (title !== undefined) {
        if (!title.trim()) throw new Error('Name is required.');
        changes.title = title.trim();
      }
      if (url !== undefined) changes.url = textOrNull(url);
      if (username !== undefined) changes.username = textOrNull(username);
      if (notes !== undefined) changes.notes = textOrNull(notes);
      if (category !== undefined) changes.category = category;
      if (isFavorite !== undefined) changes.isFavorite = isFavorite;
      if (password !== undefined) {
        const current = getSecret(id).password;
        if (requirePassword(password) !== current) {
          changes.password = password;
          changes.passwordChangedAt = timestamp;
        }
      }

      db.update(logins).set(changes).where(eq(logins.id, id)).run();
      return require(id);
    },

    remove(id: string): void {
      db.delete(logins).where(eq(logins.id, id)).run();
    },
  };
}

export type LoginRepository = ReturnType<typeof createLoginRepository>;
