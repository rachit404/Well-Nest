import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/config/env', () => ({
  getServerEnv: () => ({ PB_OCR_MODEL: 'tesseract' }),
  getLocalOcrServiceUrl: () => 'http://127.0.0.1:8000',
}));

import {
  LocalOcrProcessingError,
  recognizePdfWithLocalOcr,
} from '@/features/pb/services/local-ocr.service';

const jobId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function installFetchMock(responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('recognizePdfWithLocalOcr', () => {
  it('submits the PDF, retrieves completed page blocks, and deletes the OCR job', async () => {
    const fetchMock = installFetchMock([
      jsonResponse({ models: [{ engine_id: 'tesseract', model_version: 'Tesseract 5.5.0', available: true }] }),
      jsonResponse({ job_id: jobId, status: 'QUEUED' }, 202),
      jsonResponse({ job_id: jobId, status: 'COMPLETED' }),
      jsonResponse({
        status: 'COMPLETED',
        processing: { engine: 'tesseract', model: 'Tesseract 5.5.0', render_dpi: 200 },
        pages: [{
          page_number: 1,
          text: '2025-03-14',
          blocks: [{
            text: '2025-03-14',
            bounding_box: { x: 10, y: 20, width: 80, height: 12 },
          }],
        }],
      }),
      new Response(null, { status: 204 }),
    ]);

    const result = await recognizePdfWithLocalOcr('statement.pdf', new Uint8Array([37, 80, 68, 70]).buffer);

    expect(result).toMatchObject({
      renderDpi: 200,
      pages: [{
        page_number: 1,
        text: '2025-03-14',
        blocks: [{ bounding_box: { x: 10, y: 20, width: 80, height: 12 } }],
      }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://127.0.0.1:8000/v1/models/tesseract/ocr');
    const submitInit = fetchMock.mock.calls[1]?.[1];
    expect(submitInit?.method).toBe('POST');
    expect(submitInit?.body).toBeInstanceOf(FormData);
    if (!(submitInit?.body instanceof FormData)) throw new Error('Expected OCR upload FormData.');
    expect(submitInit.body.get('file')).toBeInstanceOf(File);
    expect(submitInit.body.get('model_version')).toBe('Tesseract 5.5.0');
    expect(fetchMock.mock.calls[4]?.[1]?.method).toBe('DELETE');
  });

  it('deletes the OCR job even when OCR processing fails', async () => {
    const fetchMock = installFetchMock([
      jsonResponse({ models: [{ engine_id: 'tesseract', model_version: 'Tesseract 5.5.0', available: true }] }),
      jsonResponse({ job_id: jobId, status: 'QUEUED' }, 202),
      jsonResponse({ job_id: jobId, status: 'FAILED' }),
      new Response(null, { status: 204 }),
    ]);

    await expect(
      recognizePdfWithLocalOcr('statement.pdf', new Uint8Array([37, 80, 68, 70]).buffer),
    ).rejects.toBeInstanceOf(LocalOcrProcessingError);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[3]?.[1]?.method).toBe('DELETE');
  });

  it('does not upload a document when only a different Tesseract version is ready', async () => {
    const fetchMock = installFetchMock([
      jsonResponse({ models: [
        { engine_id: 'rapidocr', model_version: 'PP-OCRv4 ONNX', available: true },
        { engine_id: 'tesseract', model_version: 'Tesseract 5.4.0', available: true },
      ] }),
    ]);

    await expect(
      recognizePdfWithLocalOcr('statement.pdf', new Uint8Array([37, 80, 68, 70]).buffer),
    ).rejects.toThrow('The configured OCR model is unavailable');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://127.0.0.1:8000/v1/models');
  });

  it('pins Tesseract even when RapidOCR is also available', async () => {
    const fetchMock = installFetchMock([
      jsonResponse({ models: [
        { engine_id: 'rapidocr', model_version: 'PP-OCRv4 ONNX', available: true },
        { engine_id: 'tesseract', model_version: 'Tesseract 5.5.0', available: true },
      ] }),
      jsonResponse({ job_id: jobId, status: 'QUEUED' }, 202),
      jsonResponse({ job_id: jobId, status: 'COMPLETED' }),
      jsonResponse({ status: 'COMPLETED', processing: { engine: 'tesseract', model: 'Tesseract 5.5.0' }, pages: [] }),
      new Response(null, { status: 204 }),
    ]);

    await recognizePdfWithLocalOcr('statement.pdf', new Uint8Array([37, 80, 68, 70]).buffer);

    const submitInit = fetchMock.mock.calls[1]?.[1];
    expect(submitInit?.body).toBeInstanceOf(FormData);
    if (!(submitInit?.body instanceof FormData)) throw new Error('Expected OCR upload FormData.');
    expect(submitInit.body.get('model_version')).toBe('Tesseract 5.5.0');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://127.0.0.1:8000/v1/models/tesseract/ocr');
    expect(submitInit.body.get('language')).toBe('eng');
  });
});
