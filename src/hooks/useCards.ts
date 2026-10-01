import { useQuery } from '@tanstack/react-query';

import type { CardSummary } from '@/interfaces';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';

export const cardKeys = {
  all: ['cards'] as const,
  detail: (id: string) => ['cards', id] as const,
};

/** Card summaries (no full numbers). Disabled while locked. */
export function useCards() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<CardSummary[]>({
    queryKey: cardKeys.all,
    queryFn: () => repositories().cards.list(),
    enabled: unlocked,
  });
}
