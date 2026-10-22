/** A box as fractions (0–1) of the image size, top-left origin. */
export interface MaskRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A recognised word with its box (same units as MaskRect). */
export interface WordBox extends MaskRect {
  text: string;
}

/** Characters left showing at the end of a hidden number (UIDAI masks all but 4). */
export const KEEP_LAST = 4;

const MIN_PAD_X = 0.006;
const PAD_Y_RATIO = 0.25;
/** OCR boxes run a little tight; pad by a share of the text height. */
const PAD_LEFT_RATIO = 0.3;
/** Less on the right, where the characters left showing start. */
const PAD_RIGHT_RATIO = 0.15;

const normalize = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Do two words sit on the same printed line? */
function sameLine(a: MaskRect, b: MaskRect): boolean {
  const overlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlap > Math.min(a.height, b.height) * 0.5;
}

function pad(rect: MaskRect): MaskRect {
  const padY = rect.height * PAD_Y_RATIO;
  const left = Math.max(MIN_PAD_X, rect.height * PAD_LEFT_RATIO);
  const right = Math.max(MIN_PAD_X, rect.height * PAD_RIGHT_RATIO);
  const x = Math.max(0, rect.x - left);
  const y = Math.max(0, rect.y - padY);
  return {
    x,
    y,
    width: Math.min(1, rect.x + rect.width + right) - x,
    height: Math.min(1, rect.y + rect.height + padY) - y,
  };
}

/**
 * One solid bar over the first `hide` characters of a run of words on a line,
 * so no gap between words can show a digit. A word cut part-way is covered
 * for that share of its width.
 */
function coverRun(run: WordBox[], hide: number): MaskRect[] {
  let bar = null as { left: number; right: number; top: number; bottom: number } | null;
  let offset = 0;
  for (const word of run) {
    const length = normalize(word.text).length;
    const start = offset;
    offset += length;
    if (start >= hide || length === 0) continue;
    const right = word.x + word.width * Math.min(1, (hide - start) / length);
    bar = {
      left: Math.min(bar?.left ?? word.x, word.x),
      right: Math.max(bar?.right ?? right, right),
      top: Math.min(bar?.top ?? word.y, word.y),
      bottom: Math.max(bar?.bottom ?? word.y + word.height, word.y + word.height),
    };
  }
  if (!bar) return [];
  return [
    pad({ x: bar.left, y: bar.top, width: bar.right - bar.left, height: bar.bottom - bar.top }),
  ];
}

/** Runs of consecutive same-line words that spell `target` exactly. */
function findRuns(words: WordBox[], target: string): WordBox[][] {
  const runs: WordBox[][] = [];
  for (let start = 0; start < words.length; start++) {
    let spelled = '';
    for (let end = start; end < words.length; end++) {
      const word = words[end]!;
      if (end > start && !sameLine(words[end - 1]!, word)) break;
      spelled += normalize(word.text);
      if (!target.startsWith(spelled)) break;
      if (spelled === target) {
        runs.push(words.slice(start, end + 1));
        break;
      }
    }
  }
  return runs;
}

/**
 * Boxes hiding a document number wherever it appears, leaving the last
 * `keepLast` characters readable (e.g. XXXX XXXX 9012 on an Aadhaar).
 */
export function numberMasks(words: WordBox[], number: string, keepLast = KEEP_LAST): MaskRect[] {
  const target = normalize(number);
  if (target.length <= keepLast) return [];
  return findRuns(words, target).flatMap((run) => coverRun(run, target.length - keepLast));
}

/**
 * Aadhaar-style numbers found without knowing them: three (Aadhaar) or four
 * (Virtual ID) 4-digit groups on one line, or 12 / 16 digits written together.
 * Everything but the last group is hidden. Punctuation stuck to a group
 * (OCR often reads "VID: 9111" as ":9111") doesn't stop it matching.
 */
export function digitGroupMasks(words: WordBox[]): MaskRect[] {
  const boxes: MaskRect[] = [];
  let index = 0;
  while (index < words.length) {
    const word = words[index]!;
    const digits = normalize(word.text);
    if (/^\d{12}$|^\d{16}$/.test(digits)) {
      boxes.push(...coverRun([word], digits.length - KEEP_LAST));
      index += 1;
      continue;
    }
    // The first group may carry its label ("VID:9111"); only its digits count.
    const first = trailingGroup(word);
    const run = first ? [first] : [];
    let end = index + 1;
    while (
      first &&
      end < words.length &&
      /^\d{4}$/.test(normalize(words[end]!.text)) &&
      sameLine(words[end - 1]!, words[end]!)
    ) {
      run.push(words[end]!);
      end += 1;
    }
    if (run.length === 3 || run.length === 4) {
      boxes.push(...coverRun(run, (run.length - 1) * 4));
      index = end;
    } else {
      index += 1;
    }
  }
  return boxes;
}

/** The part of a word that is its final 4-digit group, e.g. "9111" of "VID:9111". */
function trailingGroup(word: WordBox): WordBox | null {
  const match = /\d{4}$/.exec(word.text);
  if (!match || /\d/.test(word.text.slice(0, match.index))) return null;
  const share = match.index / word.text.length;
  return {
    text: match[0],
    x: word.x + word.width * share,
    y: word.y,
    width: word.width * (1 - share),
    height: word.height,
  };
}

/** "123456789012" → "XXXX XXXX 9012"; other numbers keep their last 4. */
export function maskNumberText(number: string, keepLast = KEEP_LAST): string {
  const chars = normalize(number);
  if (chars.length <= keepLast) return chars;
  const hidden = 'X'.repeat(chars.length - keepLast) + chars.slice(-keepLast);
  return chars.length === 12 && /^\d+$/.test(chars)
    ? hidden.replace(/(.{4})(?=.)/g, '$1 ')
    : hidden;
}

/** Normalised rect from two corner points, clamped to the image. */
export function rectFromPoints(a: { x: number; y: number }, b: { x: number; y: number }): MaskRect {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const x1 = clamp(Math.min(a.x, b.x));
  const y1 = clamp(Math.min(a.y, b.y));
  const x2 = clamp(Math.max(a.x, b.x));
  const y2 = clamp(Math.max(a.y, b.y));
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}
