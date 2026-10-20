import { readCardPhoto } from '@/services/scanner/cardScan';
import { useCardScanStore } from '@/stores/cardScanStore';

export type { ParsedCard } from '@/services/scanner/cardScan';
export { hasUsefulScan } from '@/utils/parseCard';

/** Camera screen side: OCR a photo (deleted right after) and hand the result to the form. */
export function useCardScan() {
  const handOff = useCardScanStore((state) => state.setPending);
  return { readPhoto: readCardPhoto, handOff };
}

/** Add-card form side: takes (and clears) a pending scan result, if any. */
export function useTakeScannedCard() {
  return useCardScanStore((state) => state.take);
}
