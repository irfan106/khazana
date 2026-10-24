import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { DOCUMENT_TYPES } from '@/constants/documentTypes';
import type { DocumentRecord } from '@/interfaces';
import { isScanRevealed } from '@/stores/scanRevealStore';

import { useConfirmIdentity } from './useConfirmIdentity';

/**
 * For screens that show a document's full number or scans (edit, share a copy). Types
 * that hide them (Aadhaar, PAN, passport) run the reveal check when the screen opens —
 * skipped right after a reveal on the detail screen — and go back if it's cancelled.
 *
 * Returns `allowed` (the screen may show the document) and `checked` (this visit passed
 * the check, so a follow-up action needn't ask again).
 */
export function useDocumentScreenGate(
  documentId: string | undefined,
  document: DocumentRecord | undefined,
  verb: string,
): { allowed: boolean; checked: boolean } {
  const confirmIdentity = useConfirmIdentity();
  const [checked, setChecked] = useState(() => !!documentId && isScanRevealed(documentId));
  const needsCheck = !!document && !!DOCUMENT_TYPES[document.type].hideScans;
  const allowed = checked || (!!document && !needsCheck);
  const typeLabel = document ? DOCUMENT_TYPES[document.type].label : null;

  useEffect(() => {
    if (!typeLabel || allowed) return;
    let cancelled = false;
    void confirmIdentity(`${verb} your ${typeLabel}`).then((ok) => {
      if (cancelled) return;
      if (ok) setChecked(true);
      else router.back();
    });
    return () => {
      cancelled = true;
    };
  }, [allowed, confirmIdentity, typeLabel, verb]);

  return { allowed, checked };
}
