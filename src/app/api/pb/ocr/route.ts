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
  if (origin?.host !== host || request.headers.get('content-type') !== 'application/pdf') {
    return new Response(null, { status: 403 });
  }
  if (!await getCurrentUser()) return new Response(null, { status: 401 });
  const maxBytes = 15 * 1024 * 1024;
  const length = Number(request.headers.get('content-length'));
  if (!length || length > maxBytes) return new Response(null, { status: 413 });
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxBytes || new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
    return new Response(null, { status: 400 });
  }
  try {
    const result = await recognizePdfWithLocalOcr('statement.pdf', bytes, request.signal);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    unstable_rethrow(error);
    return new Response(null, { status: error instanceof LocalOcrCleanupError ? 409 : 503 });
  }
});
