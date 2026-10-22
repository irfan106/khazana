import { requireNativeModule } from 'expo-modules-core';

/** A recognised word and its box, as fractions (0–1) of the image size. */
export interface OcrWord {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CardOcrNativeModule {
  /** Recognised text lines (reading order) for the image at `uri`. */
  recognizeTextAsync(uri: string): Promise<string[]>;
  recognizeWordsAsync(uri: string): Promise<OcrWord[]>;
}

const CardOcr = requireNativeModule<CardOcrNativeModule>('CardOcr');

export function recognizeText(uri: string): Promise<string[]> {
  return CardOcr.recognizeTextAsync(uri);
}

export function recognizeWords(uri: string): Promise<OcrWord[]> {
  return CardOcr.recognizeWordsAsync(uri);
}
