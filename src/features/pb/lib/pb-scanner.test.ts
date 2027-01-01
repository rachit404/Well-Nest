import { expect, it, vi } from 'vitest';
import type { PDFPageProxy } from 'pdfjs-dist';
import { startScanner } from './pb-scanner';

const createWorker = vi.hoisted(() => vi.fn());
vi.mock('tesseract.js', () => ({ createWorker, OEM: { LSTM_ONLY: 1 } }));

it('terminates a worker that finishes loading after cancellation', async () => {
  const controller = new AbortController();
  const terminate = vi.fn();
  const loading = Promise.withResolvers<{ terminate: typeof terminate }>();
  createWorker.mockReturnValueOnce(loading.promise);
  const scanner = startScanner(controller.signal, {});
  controller.abort();
  await expect(scanner).rejects.toMatchObject({ name: 'AbortError' });
  loading.resolve({ terminate });
  await loading.promise;
  expect(terminate).toHaveBeenCalledOnce();
});

it('keeps OCR assets local and releases the page canvas on interrupted recognition', async () => {
  const controller = new AbortController();
  const canvas = { width: 0, height: 0 };
  const terminate = vi.fn();
  const recognize = vi.fn(() => {
    controller.abort();
    return new Promise(() => {});
  });
  createWorker.mockResolvedValueOnce({ recognize, terminate });
  const scanner = await startScanner(controller.signal, {});
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({ width: 4000 * scale, height: 2000 * scale }),
    render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
  } as unknown as PDFPageProxy;
  vi.stubGlobal('document', { createElement: () => canvas });
  try {
    await expect(scanner.scan(page, 'sample.pdf')).rejects.toMatchObject({ name: 'AbortError' });
    expect(recognize).toHaveBeenCalledOnce();
    expect(canvas).toEqual({ width: 0, height: 0 });
    const options = createWorker.mock.lastCall![2];
    expect(options.langPath).toBe('/api/pb/ocr');
    for (const path of [options.workerPath, options.corePath]) {
      expect(new URL(path).protocol).toBe('file:');
    }
  } finally {
    vi.unstubAllGlobals();
    await scanner.close();
  }
  expect(terminate).toHaveBeenCalledOnce();
});
