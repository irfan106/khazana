import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  ME_PROFILE_ID,
  type NewProfileInput,
  type Profile,
  type ProfileUpdate,
} from '@/interfaces';
import { repositories, type SortGroup } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';

export const profileKeys = { all: ['profiles'] as const };

/**
 * Filtered lists, cached per person and per input list: the same list in gives the
 * same list out, so screens and memoised children don't redraw on every render.
 */
const filtered = new Map<string, WeakMap<object, unknown>>();

function filterFor(profileId: string | null) {
  return <T extends { profileId: string }>(items: T[]): T[] => {
    if (!profileId) return items;
    let byList = filtered.get(profileId);
    if (!byList) {
      byList = new WeakMap();
      filtered.set(profileId, byList);
    }
    let mine = byList.get(items) as T[] | undefined;
    if (!mine) {
      mine = items.filter((item) => item.profileId === profileId);
      byList.set(items, mine);
    }
    return mine;
  };
}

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

  const filter = useMemo(() => filterFor(activeId), [activeId]);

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
  /** Sort by name: new people and moves happen together or not at all. */
  const sort = useMutation({
    mutationFn: async (groups: SortGroup[]) => repositories().profiles.sort(groups),
    onSuccess: invalidate,
  });
  return { create, update, remove, sort };
}
