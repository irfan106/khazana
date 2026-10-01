import { useQuery } from '@tanstack/react-query';

import type { DocumentRecord } from '@/interfaces';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';

export const documentKeys = {
  all: ['documents'] as const,
  detail: (id: string) => ['documents', id] as const,
};

export function useDocuments() {
  const unlocked = useSessionStore((state) => state.status === 'unlocked');
  return useQuery<DocumentRecord[]>({
    queryKey: documentKeys.all,
    queryFn: () => repositories().documents.list(),
    enabled: unlocked,
  });
}
