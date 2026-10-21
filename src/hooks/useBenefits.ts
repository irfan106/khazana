import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  BenefitUpdate,
  CardBenefit,
  CardMilestone,
  MilestoneUpdate,
  NewBenefitInput,
  NewMilestoneInput,
} from '@/interfaces';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';

export const benefitKeys = { all: ['benefits'] as const };
export const milestoneKeys = { all: ['milestones'] as const };

/** Every card's perks. Disabled while locked. */
export function useBenefits() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<CardBenefit[]>({
    queryKey: benefitKeys.all,
    queryFn: () => repositories().benefits.list(),
    enabled: unlocked,
  });
}

/** Every card's spend targets. Disabled while locked. */
export function useMilestones() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<CardMilestone[]>({
    queryKey: milestoneKeys.all,
    queryFn: () => repositories().milestones.list(),
    enabled: unlocked,
  });
}

export function useBenefitMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: benefitKeys.all });

  const create = useMutation({
    mutationFn: async (input: NewBenefitInput) => repositories().benefits.create(input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: BenefitUpdate }) =>
      repositories().benefits.update(id, patch),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => repositories().benefits.remove(id),
    onSuccess: invalidate,
  });
  return { create, update, remove };
}

export function useMilestoneMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: milestoneKeys.all });

  const create = useMutation({
    mutationFn: async (input: NewMilestoneInput) => repositories().milestones.create(input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: MilestoneUpdate }) =>
      repositories().milestones.update(id, patch),
    onSuccess: invalidate,
  });
  const addSpend = useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) =>
      repositories().milestones.addSpend(id, amount),
    onSuccess: invalidate,
  });
  const reset = useMutation({
    mutationFn: async (id: string) => repositories().milestones.reset(id),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => repositories().milestones.remove(id),
    onSuccess: invalidate,
  });
  return { create, update, addSpend, reset, remove };
}
