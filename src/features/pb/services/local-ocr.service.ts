import { dependency } from '@/lib/logging/server';
import 'server-only';
import { z } from 'zod';
import { getLocalOcrServiceUrl } from '@/lib/config/env';

function ocrFetch(url: string | URL, init: RequestInit) {
  return dependency('ocr', () => fetch(url, init));
}

const jobIdSchema = z.string().regex(/^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i);
const jobStatusSchema = z.object({
  job_id: jobIdSchema,
  status: z.enum(['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED']),
});
const pageSchema = z.object({
  page_number: z.number().int().positive(),
  text: z.string(),
  blocks: z.array(z.object({
    text: z.string(),
    bounding_box: z.object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    }).nullable().optional(),
  })).default([]),
});
const resultSchema = z.object({
  status: z.literal('COMPLETED'),
  processing: z.object({
    render_dpi: z.number().positive().nullable().optional(),
  }).optional(),
  pages: z.array(pageSchema),
});
const engineListSchema = z.object({
  engines: z.array(z.object({
    engine_id: z.string(),
    available: z.boolean(),
  })),
});

export type LocalOcrPage = z.infer<typeof pageSchema>;

export class LocalOcrUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalOcrUnavailableError';
  }
}

export class LocalOcrProcessingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalOcrProcessingError';
  }
}

export class LocalOcrCleanupError extends LocalOcrUnavailableError {}

const requestTimeoutMs = 30_000;
const jobTimeoutMs = 15 * 60 * 1000;

function getServiceBaseUrl(): string {
  const serviceUrl = getLocalOcrServiceUrl();
  if (!serviceUrl) {
    throw new LocalOcrUnavailableError(
      'Local OCR is not configured in this environment. Set OCR_SERVICE_URL to a loopback service.',
    );
  }
  return serviceUrl.endsWith('/') ? serviceUrl : `${serviceUrl}/`;
}

function getEndpoint(baseUrl: string, path: string): string {
  return new URL(path, baseUrl).toString();
}

async function fetchService(
  url: string,
  init: RequestInit,
  message: string,
  timeoutMs = requestTimeoutMs,
): Promise<Response> {
  try {
    const timeout = AbortSignal.timeout(timeoutMs);
    return await ocrFetch(url, { ...init, cache: 'no-store', redirect: 'error',
      signal: init.signal ? AbortSignal.any([timeout, init.signal]) : timeout });
  } catch {
    throw new LocalOcrUnavailableError(message);
  }
}

async function readJson(response: Response, message: string): Promise<unknown> {
  try {
    return await response.json() as unknown;
  } catch {
    throw new LocalOcrProcessingError(message);
  }
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function deleteJob(baseUrl: string, jobId: string): Promise<void> {
  const jobUrl = getEndpoint(baseUrl, `v1/jobs/${jobId}`);
  let cancelRequested = false;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    let response: Response;
    try {
      response = await ocrFetch(jobUrl, {
        method: 'DELETE',
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new LocalOcrCleanupError(
        'The local OCR service could not confirm document cleanup. The statement was not imported; check the OCR service dashboard.',
      );
    }

    if (response.ok || response.status === 404) return;
    if (response.status !== 409) break;

    if (!cancelRequested) {
      try {
        await ocrFetch(getEndpoint(baseUrl, `v1/jobs/${jobId}/cancel`), {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(5_000),
        });
      } catch {
        throw new LocalOcrCleanupError(
          'The local OCR service could not cancel and clean up its temporary document. The statement was not imported; check the OCR service dashboard.',
        );
      }
      cancelRequested = true;
    }
    await wait(250);
  }

  throw new LocalOcrCleanupError(
    'The local OCR service could not confirm document cleanup. The statement was not imported; check the OCR service dashboard.',
  );
}

export async function recognizePdfWithLocalOcr(
  fileName: string,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
): Promise<{ pages: LocalOcrPage[]; renderDpi: number }> {
  const baseUrl = getServiceBaseUrl();
  const enginesResponse = await fetchService(
    getEndpoint(baseUrl, 'v1/engines'),
    { method: 'GET', signal },
    'The local OCR service is not responding. Start it on 127.0.0.1:8000 and try again.',
  );
  if (!enginesResponse.ok) {
    throw new LocalOcrProcessingError('The local OCR service could not report its engine status.');
  }
  const engineList = engineListSchema.safeParse(
    await readJson(enginesResponse, 'The local OCR service returned an invalid engine list.'),
  );
  if (!engineList.success) {
    throw new LocalOcrProcessingError('The local OCR service returned an invalid engine list.');
  }
  const engine = ['rapidocr', 'tesseract'].find((engineId) =>
    engineList.data.engines.some((candidate) => candidate.engine_id === engineId && candidate.available),
  );
  if (!engine) {
    throw new LocalOcrUnavailableError(
      'The local OCR service is running, but no OCR engine is ready. Add the local OCR model files, then try again.',
    );
  }

  const form = new FormData();
  form.set('file', new Blob([bytes], { type: 'application/pdf' }), fileName);
  form.set('engine', engine);
  form.set('language', engine === 'rapidocr' ? 'en' : 'eng');
  form.set('output_format', 'json');

  signal?.throwIfAborted();
  // Finish submission to obtain the job ID even if the client cancels during upload.
  const submitResponse = await fetchService(
    getEndpoint(baseUrl, 'v1/ocr'),
    { method: 'POST', body: form },
    'The local OCR service is not responding. Start it on 127.0.0.1:8000 and try again.',
  );
  if (!submitResponse.ok) {
    throw new LocalOcrProcessingError(
      'The local OCR service rejected this statement. Check its status and PDF limits, then try again.',
    );
  }

  const submittedJob = z.object({ job_id: jobIdSchema }).safeParse(
    await readJson(submitResponse, 'The local OCR service returned an invalid job response.'),
  );
  if (!submittedJob.success) {
    throw new LocalOcrProcessingError('The local OCR service returned an invalid job response.');
  }

  const jobId = submittedJob.data.job_id;
  const jobUrl = getEndpoint(baseUrl, `v1/jobs/${jobId}`);
  const deadline = Date.now() + jobTimeoutMs;

  try {
    while (Date.now() < deadline) {
      signal?.throwIfAborted();
      const statusResponse = await fetchService(
        jobUrl,
        { method: 'GET', signal },
        'The connection to the local OCR service was interrupted. Try the import again.',
      );
      if (!statusResponse.ok) {
        throw new LocalOcrProcessingError('The local OCR service could not read this job.');
      }

      const job = jobStatusSchema.safeParse(
        await readJson(statusResponse, 'The local OCR service returned an invalid job status.'),
      );
      if (!job.success) {
        throw new LocalOcrProcessingError('The local OCR service returned an invalid job status.');
      }

      if (job.data.status === 'FAILED' || job.data.status === 'CANCELLED' || job.data.status === 'EXPIRED') {
        throw new LocalOcrProcessingError(
          'OCR could not read this statement. Check the scan quality and local OCR engine, then try again.',
        );
      }

      if (job.data.status === 'COMPLETED') {
        const resultResponse = await fetchService(
          getEndpoint(baseUrl, `v1/jobs/${jobId}/result`),
          { method: 'GET', signal },
          'The local OCR service could not return the recognized text.',
        );
        if (!resultResponse.ok) {
          throw new LocalOcrProcessingError('The local OCR service could not return the recognized text.');
        }

        const result = resultSchema.safeParse(
          await readJson(resultResponse, 'The local OCR service returned an invalid result.'),
        );
        if (!result.success) {
          throw new LocalOcrProcessingError('The local OCR service returned an invalid result.');
        }

        return {
          pages: result.data.pages,
          renderDpi: result.data.processing?.render_dpi ?? 200,
        };
      }

      await wait(500);
    }
    throw new LocalOcrProcessingError('Local OCR took too long to process this statement. Try fewer pages.');
  } finally {
    await deleteJob(baseUrl, jobId);
  }
}
