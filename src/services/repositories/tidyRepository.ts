import { eq } from 'drizzle-orm';

import { tidyDismissals } from '../db/schema';
import type { AppDatabase } from '../db/types';
import { nowIso } from './shared';

/** Remembers which tidy-up suggestions the user ignored. */
export function createTidyRepository(db: AppDatabase) {
  return {
    ignored(): Set<string> {
      return new Set(
        db
          .select({ key: tidyDismissals.key })
          .from(tidyDismissals)
          .all()
          .map((row) => row.key),
      );
    },

    ignore(key: string): void {
      db.insert(tidyDismissals).values({ key, dismissedAt: nowIso() }).onConflictDoNothing().run();
    },

    unignore(key: string): void {
      db.delete(tidyDismissals).where(eq(tidyDismissals.key, key)).run();
    },

    /** Brings every ignored suggestion back. */
    reset(): void {
      db.delete(tidyDismissals).run();
    },
  };
}

export type TidyRepository = ReturnType<typeof createTidyRepository>;
