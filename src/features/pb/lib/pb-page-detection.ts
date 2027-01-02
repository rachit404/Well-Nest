import type { PDFPageProxy } from 'pdfjs-dist';
import { hasTransactionTable, type PdfTextItem } from './pb-parser';

// A small grayscale preview avoids running a recognition worker on full-page prose.
// Look for whitespace between text columns and repeated right-aligned endpoints.
export function hasColumnBands({ data, width, height }: ImageData) {
  const ink = new Uint16Array(width);
  const endpoints: number[] = [];
  let bands = 0;
  let lines = 0;
  let depth = 0;
  for (let y = 0; y <= height; y++) {
    const pixels: number[] = [];
    if (y < height) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 1]! < 175) pixels.push(x);
      }
    }
    // Ignore horizontal rules and isolated specks.
    if (pixels.length >= 5 && pixels.length < width * 0.8) {
      for (const x of pixels) ink[x] = 1;
      depth++;
      continue;
    }
    if (!depth) continue;
    if (depth >= 2) {
      lines++;
      let last = -1;
      let groups = 0;
      for (let x = 0; x < width; x++) {
        if (!ink[x]) continue;
        if (last < 0 || x - last > width * 0.023) groups++;
        last = x;
      }
      if (groups >= 3 && last > width * 0.55) {
        bands++;
        if (endpoints.some(end => Math.abs(end - last) < width * 0.025)) return true;
        endpoints.push(last);
      }
    }
    depth = 0;
    ink.fill(0);
  }
  // A short continuation can have just one posting.
  return bands >= 2 || (bands === 1 && lines < 12);
}

export async function isStatementPage(page: PDFPageProxy, items: PdfTextItem[], signal: AbortSignal) {
  if (hasTransactionTable(items)) return true;
  const hasText = items.some(item => item.str.trim());
  if (hasText && items.map(item => item.str).join(' ').trim().split(/\s+/).length >= 30) return false;
  if (typeof document === 'undefined') return !hasText;
  if (hasText) {
    // Some scans have a text layer for only the page number or letterhead.
    const { OPS } = await import('pdfjs-dist');
    const ops = await page.getOperatorList();
    if (!ops.fnArray.some(op => op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject)) return false;
  }
  signal.throwIfAborted();
  const size = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(540 / size.width, 850 / size.height) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d');
  if (!context) return !hasText;
  const rendering = page.render({ canvas, viewport });
  const cancel = () => rendering.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await rendering.promise;
    return hasColumnBands(context.getImageData(0, 0, canvas.width, canvas.height));
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 0;
  }
}
