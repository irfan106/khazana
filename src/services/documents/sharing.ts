import {
  FontWeight,
  ImageFormat,
  type SkCanvas,
  Skia,
  type SkTypeface,
} from '@shopify/react-native-skia';
import * as Sharing from 'expo-sharing';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';

import { recognizeWords } from '../../../modules/card-ocr';
import type { DocumentFile } from '../../interfaces/document';
import { digitGroupMasks, type MaskRect, numberMasks } from '../../utils/masking';
import { wipeBytes } from '../crypto';
import { readEncryptedFile } from '../storage/encryptedFileStore';
import { deleteTempFile, writeTempFile } from '../storage/tempFiles';
import { openTempCopy } from './documentFiles';

const JPEG_QUALITY = 90;
/** A4 in PDF points, with a margin like a photocopy. */
const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 36;
const GAP = 24;

/**
 * Finds the document number on a page image (on-device OCR on a short-lived
 * temp copy) and returns boxes that hide all but its last four characters.
 * `digitGroups` also hides Aadhaar / VID-style groups when the number isn't saved.
 */
export async function suggestMasks(
  file: DocumentFile,
  { number, digitGroups }: { number: string | null; digitGroups: boolean },
): Promise<MaskRect[]> {
  if (file.mime !== 'image/jpeg') return [];
  const copy = await openTempCopy(file, 'scan');
  try {
    const words = await recognizeWords(copy.uri);
    const known = number ? numberMasks(words, number) : [];
    if (known.length > 0 || !digitGroups) return known;
    return digitGroupMasks(words);
  } finally {
    copy.dispose();
  }
}

export interface PageEdit {
  file: DocumentFile;
  masks: MaskRect[];
}

export interface RenderedPage {
  kind: 'jpeg';
  bytes: Uint8Array;
  width: number;
  height: number;
}

/**
 * Decrypts a page, paints the masks solid black and stamps the label across it,
 * then re-encodes. Pixels under a mask are gone from the output, not hidden.
 */
export async function renderPage({ file, masks }: PageEdit, label: string): Promise<RenderedPage> {
  const original = await readEncryptedFile(file.id);
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(original));
  wipeBytes(original);
  if (!image) throw new Error('Could not read the image.');
  const width = image.width();
  const height = image.height();
  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('Could not prepare the image.');

  const canvas = surface.getCanvas();
  canvas.drawImage(image, 0, 0);
  const black = Skia.Paint();
  black.setColor(Skia.Color('#000000'));
  for (const mask of masks) {
    canvas.drawRect(
      Skia.XYWHRect(mask.x * width, mask.y * height, mask.width * width, mask.height * height),
      black,
    );
  }
  if (label.trim()) drawLabel(canvas, label.trim(), width, height);

  const snapshot = surface.makeImageSnapshot();
  const bytes = snapshot.encodeToBytes(ImageFormat.JPEG, JPEG_QUALITY);
  image.dispose();
  snapshot.dispose();
  surface.dispose();
  return { kind: 'jpeg', bytes, width, height };
}

/** System font families to try for the label (Android, then iOS names). */
const LABEL_FAMILIES = ['sans-serif', 'Roboto', 'Helvetica', 'Arial'];

function labelTypeface(): SkTypeface | null {
  const fonts = Skia.FontMgr.System();
  for (const family of LABEL_FAMILIES) {
    const typeface = fonts.matchFamilyStyle(family, {
      weight: FontWeight.Bold,
      width: 5,
      slant: 0,
    });
    if (typeface) return typeface;
  }
  return null;
}

/** Repeating diagonal label, like writing "For KYC only" across a photocopy. */
function drawLabel(canvas: SkCanvas, label: string, width: number, height: number) {
  const typeface = labelTypeface();
  if (!typeface) throw new Error('No font for the label.');
  const font = Skia.Font(typeface, Math.max(18, Math.round(Math.min(width, height) / 16)));
  const paint = Skia.Paint();
  paint.setColor(Skia.Color('rgba(200, 30, 30, 0.38)'));
  const textWidth = font.measureText(label).width;
  const step = font.getSize() * 4;
  canvas.save();
  canvas.translate(width / 2, height / 2);
  canvas.rotate(-28, 0, 0);
  const reach = Math.hypot(width, height) / 2;
  for (let y = -reach; y <= reach; y += step) {
    const offset = (Math.round(y / step) % 2) * (textWidth / 2);
    for (let x = -reach - offset; x <= reach; x += textWidth + font.getSize() * 2) {
      canvas.drawText(label, x, y, paint, font);
    }
  }
  canvas.restore();
}

export interface PdfPart {
  /** Images that share one A4 page (front and back of a card), or a PDF to append. */
  images?: RenderedPage[];
  pdf?: DocumentFile;
}

/**
 * One PDF from images and stored PDFs. Card-sized front + back go on the same
 * page, like a photocopy. Returns the bytes and how many PDFs couldn't be added
 * (password-protected ones).
 */
export async function buildPdf(
  parts: PdfPart[],
  { title, label }: { title: string; label: string },
): Promise<{ bytes: Uint8Array; skipped: number }> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setProducer('Vaultlet');
  pdf.setCreator('Vaultlet');
  let skipped = 0;

  for (const part of parts) {
    if (part.images && part.images.length > 0) {
      const page = pdf.addPage([A4.width, A4.height]);
      const slotHeight =
        (A4.height - MARGIN * 2 - GAP * (part.images.length - 1)) / part.images.length;
      let top = A4.height - MARGIN;
      for (const image of part.images) {
        const embedded = await pdf.embedJpg(image.bytes);
        const scale = Math.min((A4.width - MARGIN * 2) / image.width, slotHeight / image.height);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        page.drawImage(embedded, {
          x: (A4.width - drawWidth) / 2,
          y: top - drawHeight,
          width: drawWidth,
          height: drawHeight,
        });
        top -= drawHeight + GAP;
      }
    }
    if (part.pdf) {
      const source = await readEncryptedFile(part.pdf.id);
      try {
        const loaded = await PDFDocument.load(source);
        const pages = await pdf.copyPages(loaded, loaded.getPageIndices());
        for (const page of pages) pdf.addPage(page);
        if (label.trim()) await stampPdfLabel(pdf, pages, label.trim());
      } catch {
        skipped += 1;
      } finally {
        wipeBytes(source);
      }
    }
  }
  return { bytes: await pdf.save(), skipped };
}

/** Stored PDFs can't be painted like images, so they get the label as text. */
async function stampPdfLabel(
  pdf: PDFDocument,
  pages: ReturnType<PDFDocument['getPages']>,
  label: string,
) {
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const page of pages) {
    const { width, height } = page.getSize();
    const size = Math.min(width, height) / 16;
    page.drawText(label, {
      x: width * 0.15,
      y: height * 0.35,
      size,
      font,
      color: rgb(0.78, 0.12, 0.12),
      opacity: 0.38,
      rotate: degrees(28),
    });
  }
}

/** The bytes of a stored PDF, for sharing one as it is. */
export async function readStoredPdf(file: DocumentFile): Promise<Uint8Array> {
  return readEncryptedFile(file.id);
}

/**
 * Writes the prepared copy to a temp file, opens the share sheet and deletes the
 * copy afterwards (locking the vault also purges it).
 */
export async function shareBytes(
  bytes: Uint8Array,
  name: string,
  mimeType: 'application/pdf' | 'image/jpeg',
): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available.');
  const temp = writeTempFile(bytes, name);
  wipeBytes(bytes);
  try {
    await Sharing.shareAsync(temp.uri, { mimeType, dialogTitle: name });
  } finally {
    deleteTempFile(temp);
  }
}

/** One document's part of a shared copy: its edited pages and any stored PDFs. */
export interface ShareSource {
  pages: PageEdit[];
  pdfs: DocumentFile[];
}

const isLandscape = (page: RenderedPage) => page.width > page.height;

/**
 * Builds and shares a copy of one or more documents: a single JPEG when it's one
 * image and `asImage` is set, otherwise one PDF (card fronts and backs paired on
 * a page). Returns how many stored PDFs couldn't be included.
 */
export async function shareDocumentsCopy(
  sources: ShareSource[],
  { title, label, asImage }: { title: string; label: string; asImage: boolean },
): Promise<{ skipped: number }> {
  const allPages = sources.flatMap((source) => source.pages);
  const allPdfs = sources.flatMap((source) => source.pdfs);

  if (asImage && allPages.length === 1 && allPdfs.length === 0) {
    const page = await renderPage(allPages[0]!, label);
    await shareBytes(page.bytes, `${title}.jpg`, 'image/jpeg');
    return { skipped: 0 };
  }
  if (allPages.length === 0 && allPdfs.length === 1 && !label.trim()) {
    await shareBytes(await readStoredPdf(allPdfs[0]!), `${title}.pdf`, 'application/pdf');
    return { skipped: 0 };
  }

  const parts: PdfPart[] = [];
  for (const source of sources) {
    const rendered: RenderedPage[] = [];
    for (const page of source.pages) rendered.push(await renderPage(page, label));
    // Two card-shaped sides fit one A4 page; anything else gets a page each.
    if (rendered.length === 2 && rendered.every(isLandscape)) parts.push({ images: rendered });
    else for (const page of rendered) parts.push({ images: [page] });
    for (const pdf of source.pdfs) parts.push({ pdf });
  }
  const { bytes, skipped } = await buildPdf(parts, { title, label });
  for (const part of parts) for (const image of part.images ?? []) wipeBytes(image.bytes);
  await shareBytes(bytes, `${title}.pdf`, 'application/pdf');
  return { skipped };
}
