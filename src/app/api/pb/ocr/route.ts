import { unstable_rethrow } from 'next/navigation';
import { apiRoute } from '@/lib/api/route';
import { getCurrentUser } from '@/lib/auth/session';
import { getPbDevOcr } from '@/lib/config/env';
import { LocalOcrCleanupError, recognizePdfWithLocalOcr } from '@/features/pb/services/local-ocr.service';

// Temporary recognition only. No account selection, ledger writes or original filename.
export const POST = apiRoute('/api/pb/ocr', 'POST', async (request: Request) => {
  const host = request.headers.get('host');
  const config = getPbDevOcr(host);
  if (!config || config.mode === 'tesseract') return new Response(null, { status: 404 });
  const origin = URL.parse(request.headers.get('origin') ?? '');
  const type = request.headers.get('content-type');
  const multipart = type?.startsWith('multipart/form-data;');
  if (origin?.host !== host || (!multipart && type !== 'application/pdf')) {
    return new Response(null, { status: 403 });
  }
  if (!await getCurrentUser()) return new Response(null, { status: 401 });
  const maxBytes = 15 * 1024 * 1024;
  const length = Number(request.headers.get('content-length'));
  if (!length || length > maxBytes + (multipart ? 8192 : 0)) return new Response(null, { status: 413 });
  let bytes: ArrayBuffer;
  let password: string | undefined;
  let pageNumbers: number[] | undefined;
  if (multipart) {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    const secret = form?.get('password');
    const range = form?.get('page_range');
    if (range != null) {
      if (typeof range !== 'string' || !/^[1-9]\d{0,2}(?:,[1-9]\d{0,2}){0,249}$/.test(range)) {
        return new Response(null, { status: 400 });
      }
      pageNumbers = range.split(',').map(Number);
      if (pageNumbers.some((n, i, pages) => n > 250 || (i > 0 && n <= pages[i - 1]!))) {
        return new Response(null, { status: 400 });
      }
    }
    if (!(file instanceof File) || (secret != null && (typeof secret !== 'string' || secret.length > 1024))) {
      return new Response(null, { status: 400 });
    }
    password = secret ?? undefined;
    bytes = await file.arrayBuffer();
  } else {
    bytes = await request.arrayBuffer();
  }
  if (bytes.byteLength > maxBytes || new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
    return new Response(null, { status: 400 });
  }
  try {
    const result = await recognizePdfWithLocalOcr('statement.pdf', bytes, request.signal, password, pageNumbers);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    unstable_rethrow(error);
    return new Response(null, { status: error instanceof LocalOcrCleanupError ? 409 : 503 });
  }
});
