import type { StatementContext } from './pb-templates';
import type { PDFPageProxy } from 'pdfjs-dist';
import { createWorker, OEM } from 'tesseract.js';
import { getPdfOcrColumnLayout, hasOcrTransactions, parsePdfOcrPage } from './pb-parser';

export async function startScanner(signal: AbortSignal, context: StatementContext) {
  signal.throwIfAborted();
  const init = Promise.withResolvers<never>();
  const loading = createWorker('eng', OEM.LSTM_ONLY, {
    langPath: '/api/pb/ocr',
    workerPath: new URL('tesseract.js/dist/worker.min.js', import.meta.url).href,
    corePath: new URL('tesseract.js-core/tesseract-core-lstm.wasm.js', import.meta.url).href,
    workerBlobURL: false,
    cacheMethod: 'none',
    // Report failures through the per-page warning instead of logging statement details.
    errorHandler: init.reject,
  });
  const stop = () => init.reject(signal.reason);
  signal.addEventListener('abort', stop, { once: true });
  const worker = await Promise.race([loading, init.promise]).catch(error => {
    void loading.then(late => late.terminate(), () => {});
    throw error;
  }).finally(() => signal.removeEventListener('abort', stop));
  let layout: ReturnType<typeof getPdfOcrColumnLayout>;
  return {
    close: () => worker.terminate(),
    async scan(page: PDFPageProxy, name: string) {
      signal.throwIfAborted();
      const size = page.getViewport({ scale: 1 });
      const scale = Math.min(3, Math.sqrt(8_000_000 / (size.width * size.height)));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const render = page.render({ canvas, viewport });
      const interrupted = Promise.withResolvers<never>();
      const cancel = () => {
        render.cancel();
        interrupted.reject(signal.reason);
      };
      signal.addEventListener('abort', cancel, { once: true });
      try {
        await Promise.race([render.promise, interrupted.promise]);
        signal.throwIfAborted();
        const { data: result } = await Promise.race([
          worker.recognize(canvas, {}, { text: true, blocks: true }), interrupted.promise,
        ]);
        const blocks = (result.blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph =>
          paragraph.lines.flatMap(line => line.words.map(({ text, bbox }) => ({
            text, bounding_box: { x: bbox.x0, y: bbox.y0, width: bbox.x1 - bbox.x0, height: bbox.y1 - bbox.y0 },
          })))));
        const dpi = 72 * scale;
        if (!hasOcrTransactions(blocks, result.text, dpi)) return [];
        layout = getPdfOcrColumnLayout(blocks, dpi) ?? layout;
        return parsePdfOcrPage(blocks, result.text, name, page.pageNumber, '', dpi, layout, context);
      } finally {
        signal.removeEventListener('abort', cancel);
        canvas.width = canvas.height = 0;
      }
    },
  };
}
