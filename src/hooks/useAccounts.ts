import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type {
  BankAccountPins,
  BankAccountSecret,
  BankAccountSummary,
  BankAccountUpdate,
  NewBankAccountInput,
} from '@/interfaces';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';

import { cardKeys } from './useCards';
import { useRevealGate } from './useStepUp';

export const accountKeys = {
  all: ['accounts'] as const,
};

/** Bank account summaries (no numbers or PINs). Disabled while locked. */
export function useAccounts() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<BankAccountSummary[]>({
    queryKey: accountKeys.all,
    queryFn: () => repositories().accounts.list(),
    enabled: unlocked,
  });
}

export function useAccount(id: string | undefined): BankAccountSummary | undefined {
  const { data } = useAccounts();
  return id ? data?.find((account) => account.id === id) : undefined;
}

export function useAccountMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: accountKeys.all });

  const create = useMutation({
    mutationFn: async (input: NewBankAccountInput) => repositories().accounts.create(input),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: BankAccountUpdate }) =>
      repositories().accounts.update(id, patch),
    onSuccess: invalidate,
  });

  // Removing an account unlinks its cards, so both lists refresh.
  const remove = useMutation({
    mutationFn: async (id: string) => repositories().accounts.remove(id),
    onSuccess: () =>
      Promise.all([invalidate(), queryClient.invalidateQueries({ queryKey: cardKeys.all })]),
  });

  return { create, update, remove };
}

/** Account number + login IDs, behind the reveal gate ("Confirm before revealing"). */
export function useAccountSecret() {
  const revealGate = useRevealGate();

  return useCallback(
    async (id: string, reason: string): Promise<BankAccountSecret | null> => {
      if (!(await revealGate(reason))) return null;
      return repositories().accounts.getSecret(id);
    },
    [revealGate],
  );
}

/** MPIN + UPI PIN. Asks every time, whatever the settings say. */
export function useAccountPins() {
  const revealGate = useRevealGate();

  return useCallback(
    async (id: string, reason: string): Promise<BankAccountPins | null> => {
      if (!(await revealGate(reason, { always: true }))) return null;
      return repositories().accounts.getPins(id);
    },
    [revealGate],
  );
}
