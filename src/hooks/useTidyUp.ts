import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';
import { tidySuggestions, type TidyMember } from '@/utils/tidyUp';

import { useAccountMutations, useAccounts } from './useAccounts';
import { useCardMutations, useCards } from './useCards';
import { useDocumentCovers, useDocumentMutations, useDocuments } from './useDocuments';
import { useLoginMutations, useLogins } from './useLogins';

export const tidyKeys = { ignored: ['tidy', 'ignored'] as const };

function useIgnored() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<Set<string>>({
    queryKey: tidyKeys.ignored,
    queryFn: () => repositories().tidy.ignored(),
    enabled: unlocked,
  });
}

/**
 * Duplicates, long-expired items and documents without scans, minus ignored ones,
 * plus how many were ignored (so they can be brought back). With a person given,
 * only their items count.
 */
export function useTidySuggestions(profileId: string | null = null) {
  const { data: cards = [] } = useCards();
  const { data: documents = [] } = useDocuments();
  const { data: covers = {} } = useDocumentCovers();
  const { data: accounts = [] } = useAccounts();
  const { data: logins = [] } = useLogins();
  const { data: ignored = new Set<string>() } = useIgnored();
  const [now] = useState(() => new Date());

  return useMemo(() => {
    const own = <T extends { profileId: string }>(items: T[]) =>
      profileId ? items.filter((item) => item.profileId === profileId) : items;
    const input = {
      cards: own(cards),
      documents: own(documents),
      accounts: own(accounts),
      logins: own(logins),
      documentsWithFiles: new Set(Object.keys(covers)),
    };
    const suggestions = tidySuggestions({ ...input, ignored }, now);
    const ignoredCount =
      ignored.size > 0
        ? tidySuggestions({ ...input, ignored: new Set() }, now).length - suggestions.length
        : 0;
    return { suggestions, ignoredCount };
  }, [cards, documents, covers, accounts, logins, ignored, now, profileId]);
}

export function useTidyActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: tidyKeys.ignored });
  const cards = useCardMutations();
  const documents = useDocumentMutations();
  const accounts = useAccountMutations();
  const logins = useLoginMutations();

  const ignore = useMutation({
    mutationFn: async (key: string) => repositories().tidy.ignore(key),
    onSuccess: invalidate,
  });
  const reset = useMutation({
    mutationFn: async () => repositories().tidy.reset(),
    onSuccess: invalidate,
  });

  /** Deletes the saved item a suggestion points at. */
  const remove = (member: TidyMember) => {
    switch (member.entity) {
      case 'card':
        return cards.remove.mutateAsync(member.id);
      case 'document':
        return documents.remove.mutateAsync(member.id);
      case 'account':
        return accounts.remove.mutateAsync(member.id);
      case 'login':
        return logins.remove.mutateAsync(member.id);
    }
  };

  return { ignore, reset, remove };
}
