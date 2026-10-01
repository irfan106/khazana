import { File } from 'expo-file-system';
import { ImageManipulator, type ImageRef, SaveFormat } from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';

import type { DocumentFile, DocumentFileRole } from '../../interfaces/document';
import { bytesToBase64, wipeBytes } from '../crypto';
import { repositories } from '../repositories';
import {
  deleteEncryptedFile,
  type FileVariant,
  readEncryptedFile,
  writeEncryptedFile,
} from '../storage/encryptedFileStore';
import { deleteCaptureFile, deleteTempFile, writeTempFile } from '../storage/tempFiles';

/** Long edge of stored images / thumbnails (PLAN §8.9). */
const MAX_IMAGE_EDGE = 2400;
const THUMB_EDGE = 720;
const IMAGE_QUALITY = 0.85;
const THUMB_QUALITY = 0.7;
export const MAX_PDF_BYTES = 25 * 1024 * 1024;

/** A file handed back by the scanner / photo library / document picker. */
export interface CaptureSource {
  uri: string;
  kind: 'image' | 'pdf';
}

export class FileTooLargeError extends Error {
  constructor() {
    super('File is too large.');
    this.name = 'FileTooLargeError';
  }
}

async function renderJpeg(source: ImageRef, maxEdge: number, quality: number) {
  const longEdge = Math.max(source.width, source.height);
  const context = ImageManipulator.manipulate(source);
  if (longEdge > maxEdge) {
    context.resize(
      source.width >= source.height
        ? { width: maxEdge, height: null }
        : { width: null, height: maxEdge },
    );
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  rendered.release();
  context.release();
  const file = new File(saved.uri);
  try {
    return await file.bytes();
  } finally {
    deleteCaptureFile(saved.uri);
  }
}

/** Resize + re-encode (drops EXIF, incl. location) → JPEG bytes and thumbnail bytes. */
async function prepareImage(uri: string): Promise<{ image: Uint8Array; thumb: Uint8Array }> {
  const context = ImageManipulator.manipulate(uri);
  const decoded = await context.renderAsync();
  try {
    const image = await renderJpeg(decoded, MAX_IMAGE_EDGE, IMAGE_QUALITY);
    const thumb = await renderJpeg(decoded, THUMB_EDGE, THUMB_QUALITY);
    return { image, thumb };
  } finally {
    decoded.release();
    context.release();
  }
}

async function storeCapture(
  documentId: string,
  source: CaptureSource,
  role: DocumentFileRole,
): Promise<DocumentFile> {
  try {
    if (source.kind === 'pdf') {
      const file = new File(source.uri);
      if (file.size > MAX_PDF_BYTES) throw new FileTooLargeError();
      const bytes = await file.bytes();
      const stored = writeEncryptedFile(bytes);
      wipeBytes(bytes);
      return repositories().documents.files.add({
        id: stored.id,
        documentId,
        role: 'pdf',
        mime: 'application/pdf',
        size: stored.size,
      });
    }

    const { image, thumb } = await prepareImage(source.uri);
    const stored = writeEncryptedFile(image, thumb);
    wipeBytes(image);
    wipeBytes(thumb);
    return repositories().documents.files.add({
      id: stored.id,
      documentId,
      role,
      mime: 'image/jpeg',
      size: stored.size,
      hasThumbnail: true,
    });
  } finally {
    deleteCaptureFile(source.uri);
  }
}

/**
 * Encrypts and attaches captures in order. Plaintext sources are deleted whether or
 * not the import succeeds. If one fails, the ones already stored stay attached.
 */
export async function attachDocumentFiles(
  documentId: string,
  sources: { source: CaptureSource; role: DocumentFileRole }[],
): Promise<DocumentFile[]> {
  const attached: DocumentFile[] = [];
  try {
    for (const { source, role } of sources) {
      attached.push(await storeCapture(documentId, source, role));
    }
  } finally {
    // Don't leave plaintext behind for the sources we never reached.
    for (const { source } of sources.slice(attached.length + 1)) deleteCaptureFile(source.uri);
  }
  return attached;
}

export function discardCaptures(sources: CaptureSource[]): void {
  for (const source of sources) deleteCaptureFile(source.uri);
}

export function removeDocumentFile(fileId: string): void {
  repositories().documents.files.remove(fileId);
  deleteEncryptedFile(fileId);
}

/** Deletes the record, its file metadata and every encrypted blob. */
export function removeDocument(documentId: string): void {
  const fileIds = repositories().documents.remove(documentId);
  for (const id of fileIds) deleteEncryptedFile(id);
}

/** Decrypted image as a data URI, held only in memory (expo-image with cachePolicy "none"). */
export async function readImageDataUri(
  fileId: string,
  variant: FileVariant = 'original',
): Promise<string> {
  const bytes = await readEncryptedFile(fileId, variant);
  const base64 = bytesToBase64(bytes);
  wipeBytes(bytes);
  return `data:image/jpeg;base64,${base64}`;
}

const extensionFor = (mime: string) => (mime === 'application/pdf' ? 'pdf' : 'jpg');

/**
 * Decrypts to a temp file for consumers that need a path (PDF viewer).
 * Call the returned `dispose` when done; locking the vault also purges it.
 */
export async function openTempCopy(
  file: DocumentFile,
  baseName: string,
): Promise<{ uri: string; dispose: () => void }> {
  const bytes = await readEncryptedFile(file.id);
  const temp = writeTempFile(bytes, `${baseName}.${extensionFor(file.mime)}`);
  wipeBytes(bytes);
  return { uri: temp.uri, dispose: () => deleteTempFile(temp) };
}

/** Shares an unencrypted copy via the system sheet, then deletes it. */
export async function shareDocumentFile(file: DocumentFile, baseName: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available.');
  const copy = await openTempCopy(file, baseName);
  try {
    await Sharing.shareAsync(copy.uri, { mimeType: file.mime, dialogTitle: baseName });
  } finally {
    copy.dispose();
  }
}
