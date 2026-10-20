import { requireNativeModule } from 'expo-modules-core';

interface CardOcrNativeModule {
  /** Recognised text lines (reading order) for the image at `uri`. */
  recognizeTextAsync(uri: string): Promise<string[]>;
}

const CardOcr = requireNativeModule<CardOcrNativeModule>('CardOcr');

export function recognizeText(uri: string): Promise<string[]> {
  return CardOcr.recognizeTextAsync(uri);
}
