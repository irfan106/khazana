import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { BundleUpdate, DocumentBundle, DocumentFile, NewBundleInput } from '@/interfaces';
import { type ShareSource, shareDocumentsCopy, suggestMasks } from '@/services/documents';
import { withExternalActivity } from '@/services/externalActivity';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';

import { useRevealGate } from './useStepUp';

export type { PageEdit, ShareSource } from '@/services/documents';

export const bundleKeys = { all: ['bundles'] as const };
export const renewalKeys = {
  all: ['renewalChecks'] as const,
  document: (id: string) => ['renewalChecks', id] as const,
};

function useUnlocked() {
  return useSessionStore((state) => state.status === 'unlocked');
}

export function useBundles() {
  const unlocked = useUnlocked();
  return useQuery<DocumentBundle[]>({
    queryKey: bundleKeys.all,
    queryFn: () => repositories().bundles.list(),
    enabled: unlocked,
  });
}

export function useBundle(id: string | undefined): DocumentBundle | undefined {
  const { data } = useBundles();
  return id ? data?.find((bundle) => bundle.id === id) : undefined;
}

export function useBundleMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: bundleKeys.all });

  const create = useMutation({
    mutationFn: async (input: NewBundleInput) => repositories().bundles.create(input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: BundleUpdate }) =>
      repositories().bundles.update(id, patch),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => repositories().bundles.remove(id),
    onSuccess: invalidate,
  });
  return { create, update, remove };
}

/** Ticked renewal checklist items of one document. */
export function useRenewalChecks(documentId: string | undefined) {
  const unlocked = useUnlocked();
  return useQuery<Set<string>>({
    queryKey: renewalKeys.document(documentId ?? ''),
    queryFn: () =>
      new Set(
        repositories()
          .renewalChecks.list(documentId!)
          .map((check) => check.itemId),
      ),
    enabled: unlocked && !!documentId,
  });
}

export function useRenewalCheckToggle(documentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, done }: { itemId: string; done: boolean }) =>
      repositories().renewalChecks.set(documentId, itemId, done),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: renewalKeys.document(documentId) }),
  });
}

/** Finds the document number on a page and returns boxes hiding all but its last 4. */
export function useSuggestMasks() {
  return useCallback(
    (file: DocumentFile, options: { number: string | null; digitGroups: boolean }) =>
      suggestMasks(file, options),
    [],
  );
}

/**
 * Builds the masked / labelled copy and opens the share sheet without tripping auto-lock.
 * The copy leaves the phone unencrypted (and the scan shows the full number unless it
 * was hidden), so it goes through the same reveal check as showing a number. Null when
 * that check is cancelled. `confirmed`: the screen already passed that check on opening
 * (useDocumentScreenGate), so don't ask twice.
 */
export function useShareCopy() {
  const revealGate = useRevealGate();
  return useCallback(
    async (
      sources: ShareSource[],
      options: { title: string; label: string; asImage: boolean },
      { confirmed = false }: { confirmed?: boolean } = {},
    ): Promise<{ skipped: number } | null> => {
      if (!confirmed && !(await revealGate(`Share a copy of ${options.title}`))) return null;
      return withExternalActivity(() => shareDocumentsCopy(sources, options));
    },
    [revealGate],
  );
}

/** Files of several documents at once (a bundle's pages). */
export function useFilesOf(documentIds: string[]) {
  const unlocked = useUnlocked();
  return useQuery<Record<string, DocumentFile[]>>({
    queryKey: ['documents', 'filesOf', ...documentIds],
    queryFn: () =>
      Object.fromEntries(
        documentIds.map((id) => [id, repositories().documents.files.list(id)] as const),
      ),
    enabled: unlocked && documentIds.length > 0,
  });
}
