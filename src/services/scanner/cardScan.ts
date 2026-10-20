import { recognizeText } from '../../../modules/card-ocr';
import { type ParsedCard, parseCard } from '../../utils/parseCard';
import { deleteCaptureFile } from '../storage/tempFiles';

export type { ParsedCard } from '../../utils/parseCard';

/**
 * Reads a photo of a card on-device and deletes the photo straight away —
 * the image is never stored or uploaded. Returns form prefill guesses.
 */
export async function readCardPhoto(uri: string): Promise<ParsedCard> {
  try {
    const lines = await recognizeText(uri);
    return parseCard(lines);
  } finally {
    deleteCaptureFile(uri);
  }
}
