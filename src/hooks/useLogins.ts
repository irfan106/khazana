import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type {
  LoginHealth,
  LoginSecret,
  LoginSummary,
  LoginUpdate,
  NewLoginInput,
} from '@/interfaces';
import { generatePassword } from '@/services/crypto';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';
import type { PasswordOptions } from '@/utils/passwords';
import { useRevealGate } from './useStepUp';

export const loginKeys = {
  all: ['logins'] as const,
  health: ['logins', 'health'] as const,
};

/** Login summaries (no passwords or notes). Disabled while locked. */
export function useLogins() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<LoginSummary[]>({
    queryKey: loginKeys.all,
    queryFn: () => repositories().logins.list(),
    enabled: unlocked,
  });
}

export function useLogin(id: string | undefined): LoginSummary | undefined {
  const { data } = useLogins();
  return id ? data?.find((login) => login.id === id) : undefined;
}

/** Weak / reused flags by login id. */
export function useLoginHealth() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<Record<string, LoginHealth>>({
    queryKey: loginKeys.health,
    queryFn: () => repositories().logins.health(),
    enabled: unlocked,
  });
}

export function useLoginMutations() {
  const queryClient = useQueryClient();
  // Prefix match refreshes the list and the health flags together.
  const invalidate = () => queryClient.invalidateQueries({ queryKey: loginKeys.all });

  const create = useMutation({
    mutationFn: async (input: NewLoginInput) => repositories().logins.create(input),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: LoginUpdate }) =>
      repositories().logins.update(id, patch),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => repositories().logins.remove(id),
    onSuccess: invalidate,
  });

  return { create, update, remove };
}

/** Password + notes. Asks every time, whatever the settings say. */
export function useLoginSecret() {
  const revealGate = useRevealGate();

  return useCallback(
    async (id: string, reason: string): Promise<LoginSecret | null> => {
      if (!(await revealGate(reason, { always: true }))) return null;
      return repositories().logins.getSecret(id);
    },
    [revealGate],
  );
}

export function useGeneratePassword() {
  return useCallback((options: PasswordOptions) => generatePassword(options), []);
}
