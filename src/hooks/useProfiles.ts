import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import {
  ME_PROFILE_ID,
  type NewProfileInput,
  type Profile,
  type ProfileUpdate,
} from '@/interfaces';
import { type ProfileEntity, repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';

export const profileKeys = { all: ['profiles'] as const };

/** Every person, "Me" first. */
export function useProfiles() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<Profile[]>({
    queryKey: profileKeys.all,
    queryFn: () => repositories().profiles.list(),
    enabled: unlocked,
  });
}

/** id → person, for badges and labels. */
export function useProfileMap() {
  const { data: profiles = [] } = useProfiles();
  return useMemo(() => new Map(profiles.map((profile) => [profile.id, profile])), [profiles]);
}

/**
 * The person the app is showing (null = everyone) and a filter for lists.
 * A remembered person that no longer exists falls back to everyone.
 */
export function useActiveProfile() {
  const { data: profiles = [] } = useProfiles();
  const storedId = useSettingsStore((state) => state.activeProfileId);
  const setActiveId = useSettingsStore((state) => state.setActiveProfileId);
  const active = storedId ? profiles.find((profile) => profile.id === storedId) : undefined;
  const activeId = active?.id ?? null;

  const filter = useCallback(
    <T extends { profileId: string }>(items: T[]): T[] =>
      activeId ? items.filter((item) => item.profileId === activeId) : items,
    [activeId],
  );

  return {
    profiles,
    active,
    activeId,
    /** Owner for something new: the selected person, else "Me". */
    defaultOwnerId: activeId ?? ME_PROFILE_ID,
    /** Only worth showing people UI once there's more than "Me". */
    hasFamily: profiles.length > 1,
    setActiveId,
    filter,
  };
}

export function useProfileMutations() {
  const queryClient = useQueryClient();
  // Owners appear on every list, so refresh everything.
  const invalidate = () => queryClient.invalidateQueries();

  const create = useMutation({
    mutationFn: async (input: NewProfileInput) => repositories().profiles.create(input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: ProfileUpdate }) =>
      repositories().profiles.update(id, patch),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => repositories().profiles.remove(id),
    onSuccess: invalidate,
  });
  const assign = useMutation({
    mutationFn: async (moves: { entity: ProfileEntity; ids: string[]; profileId: string }[]) => {
      const repo = repositories().profiles;
      for (const move of moves) repo.assign(move.entity, move.ids, move.profileId);
    },
    onSuccess: invalidate,
  });
  return { create, update, remove, assign };
}
