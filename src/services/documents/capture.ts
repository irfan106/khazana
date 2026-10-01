import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import DocumentScanner, {
  ResponseType,
  ScanDocumentResponseStatus,
} from 'react-native-document-scanner-plugin';

import type { CaptureSource } from './documentFiles';

/**
 * Native capture UIs. Each returns plaintext files in the app cache; callers must
 * hand them to `attachDocumentFiles` (which deletes them) or `discardCaptures`.
 */

const toFileUri = (path: string) => (path.startsWith('file://') ? path : `file://${path}`);

/** Edge-detecting scanner (ML Kit on Android, VisionKit on iOS). Empty when cancelled. */
export async function scanDocumentPages(maxPages = 6): Promise<CaptureSource[]> {
  const result = await DocumentScanner.scanDocument({
    maxNumDocuments: maxPages,
    croppedImageQuality: 95,
    responseType: ResponseType.ImageFilePath,
  });
  if (result.status !== ScanDocumentResponseStatus.Success) return [];
  return (result.scannedImages ?? []).map((path) => ({ uri: toFileUri(path), kind: 'image' }));
}

export async function pickPhotos(limit = 6): Promise<CaptureSource[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    quality: 1,
    exif: false,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) => ({ uri: asset.uri, kind: 'image' }));
}

export async function pickPdf(): Promise<CaptureSource[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) => ({ uri: asset.uri, kind: 'pdf' }));
}
