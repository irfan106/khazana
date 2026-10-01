import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

import type {
  DocumentFile,
  DocumentFileRole,
  DocumentRecord,
  DocumentUpdate,
  NewDocumentInput,
} from '@/interfaces';
import {
  attachDocumentFiles,
  type CaptureSource,
  discardCaptures,
  FileTooLargeError,
  openTempCopy,
  pickPdf,
  pickPhotos,
  readImageDataUri,
  removeDocument,
  removeDocumentFile,
  scanDocumentPages,
  shareDocumentFile,
} from '@/services/documents';
import { withExternalActivity } from '@/services/externalActivity';
import { repositories } from '@/services/repositories';
import { useSessionStore } from '@/stores/sessionStore';

export type { CaptureSource } from '@/services/documents';
export { FileTooLargeError } from '@/services/documents';

export const documentKeys = {
  all: ['documents'] as const,
  files: (id: string) => ['documents', id, 'files'] as const,
  image: (fileId: string, variant: 'original' | 'thumb') =>
    ['documents', 'image', fileId, variant] as const,
};

function useUnlocked() {
  return useSessionStore((state) => state.status === 'unlocked');
}

export function useDocuments() {
  const unlocked = useUnlocked();
  return useQuery<DocumentRecord[]>({
    queryKey: documentKeys.all,
    queryFn: () => repositories().documents.list(),
    enabled: unlocked,
  });
}

export function useDocument(id: string | undefined): DocumentRecord | undefined {
  const { data } = useDocuments();
  return id ? data?.find((document) => document.id === id) : undefined;
}

export function useDocumentFiles(documentId: string | undefined) {
  const unlocked = useUnlocked();
  return useQuery<DocumentFile[]>({
    queryKey: documentKeys.files(documentId ?? ''),
    queryFn: () => repositories().documents.files.list(documentId!),
    enabled: unlocked && !!documentId,
  });
}

/** First file per document, for grid thumbnails. */
export function useDocumentCovers() {
  const unlocked = useUnlocked();
  return useQuery<Record<string, DocumentFile>>({
    queryKey: [...documentKeys.all, 'covers'],
    queryFn: () => {
      const repo = repositories().documents;
      const covers: Record<string, DocumentFile> = {};
      for (const document of repo.list()) {
        const [first] = repo.files.list(document.id);
        if (first) covers[document.id] = first;
      }
      return covers;
    },
    enabled: unlocked,
  });
}

/**
 * Decrypted image (data URI) kept in memory only. Thumbnails linger a little for
 * smooth scrolling; full images are dropped soon after the viewer closes.
 * The whole query cache is cleared on lock.
 */
export function useDocumentImage(fileId: string | undefined, variant: 'original' | 'thumb') {
  const unlocked = useUnlocked();
  return useQuery<string>({
    queryKey: documentKeys.image(fileId ?? '', variant),
    queryFn: () => readImageDataUri(fileId!, variant),
    enabled: unlocked && !!fileId,
    gcTime: variant === 'thumb' ? 5 * 60_000 : 15_000,
  });
}

export interface PendingAttachment {
  source: CaptureSource;
  role: DocumentFileRole;
}

export function useDocumentMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: documentKeys.all });

  const create = useMutation({
    mutationFn: async ({
      input,
      attachments,
    }: {
      input: NewDocumentInput;
      attachments: PendingAttachment[];
    }) => {
      const document = repositories().documents.create(input);
      try {
        await attachDocumentFiles(document.id, attachments);
      } catch (error) {
        // All or nothing: a half-saved document would be duplicated on retry.
        removeDocument(document.id);
        throw error;
      }
      return document;
    },
    onSettled: invalidate,
  });

  const update = useMutation({
    mutationFn: async ({
      id,
      patch,
      attachments = [],
      removedFileIds = [],
    }: {
      id: string;
      patch: DocumentUpdate;
      attachments?: PendingAttachment[];
      removedFileIds?: string[];
    }) => {
      const document = repositories().documents.update(id, patch);
      for (const fileId of removedFileIds) removeDocumentFile(fileId);
      await attachDocumentFiles(id, attachments);
      return document;
    },
    onSettled: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => removeDocument(id),
    onSettled: invalidate,
  });

  return { create, update, remove };
}

/** Opens the scanner / photo library / file picker without tripping auto-lock. */
export function useDocumentCapture() {
  return {
    scan: () => withExternalActivity(() => scanDocumentPages()),
    photos: (limit?: number) => withExternalActivity(() => pickPhotos(limit)),
    pdf: () => withExternalActivity(() => pickPdf()),
    discard: discardCaptures,
  };
}

export function useShareDocumentFile() {
  return useCallback(
    (file: DocumentFile, baseName: string) =>
      withExternalActivity(() => shareDocumentFile(file, baseName)),
    [],
  );
}

/** Decrypts a file to a temp path while mounted (PDF viewer); deleted on unmount. */
export function useTempFileUri(file: DocumentFile | undefined, baseName: string) {
  const [state, setState] = useState<{ fileId: string; uri: string } | null>(null);
  const [error, setError] = useState<{ fileId: string } | null>(null);

  useEffect(() => {
    if (!file) return;
    let dispose: (() => void) | null = null;
    let cancelled = false;
    openTempCopy(file, baseName).then(
      (copy) => {
        if (cancelled) copy.dispose();
        else {
          dispose = copy.dispose;
          setState({ fileId: file.id, uri: copy.uri });
        }
      },
      () => {
        if (!cancelled) setError({ fileId: file.id });
      },
    );
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [file, baseName]);

  return {
    uri: file && state?.fileId === file.id ? state.uri : null,
    failed: !!file && error?.fileId === file.id,
  };
}

export const isFileTooLarge = (error: unknown) => error instanceof FileTooLargeError;
