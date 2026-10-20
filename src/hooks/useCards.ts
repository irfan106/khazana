import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { CardSecret, CardSummary, CardUpdate, NewCardInput } from '@/interfaces';
import { confirmEveryTime, confirmWithBiometrics, getBiometricCapability } from '@/services/auth';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';

export const cardKeys = {
  all: ['cards'] as const,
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

export function useCard(id: string | undefined): CardSummary | undefined {
  const { data } = useCards();
  return id ? data?.find((card) => card.id === id) : undefined;
}

export function useCardMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: cardKeys.all });

  const create = useMutation({
    mutationFn: async (input: NewCardInput) => repositories().cards.create(input),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: CardUpdate }) =>
      repositories().cards.update(id, patch),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => repositories().cards.remove(id),
    onSuccess: invalidate,
  });

  const move = useMutation({
    mutationFn: async ({ id, sortOrder }: { id: string; sortOrder: number }) =>
      repositories().cards.move(id, sortOrder),
    onSuccess: invalidate,
  });

  return { create, update, remove, move };
}

/**
 * Full number + CVV on explicit user action. Asks for biometrics first when the
 * "reveal requires auth" setting is on. Never cached in React Query.
 */
export function useCardSecret() {
  const revealRequiresAuth = useSettingsStore((state) => state.revealRequiresAuth);

  return useCallback(
    async (id: string, reason = 'Reveal card details'): Promise<CardSecret | null> => {
      if (revealRequiresAuth) {
        const capability = await getBiometricCapability();
        if (capability.available && !(await confirmWithBiometrics(reason))) return null;
      }
      return repositories().cards.getSecret(id);
    },
    [revealRequiresAuth],
  );
}

/** ATM / card PIN (null when not verified). Asks for biometrics every time, whatever the settings say. */
export function useCardPin() {
  return useCallback(async (id: string, reason: string): Promise<string | null> => {
    if (!(await confirmEveryTime(reason))) return null;
    return repositories().cards.getPin(id) ?? '';
  }, []);
}
