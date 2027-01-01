import { apiRoute } from '@/lib/api/route';
import { unstable_rethrow } from 'next/navigation';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { importPbPdf } from '@/features/pb/services/pb.service';
import { DomainError } from '@/lib/errors/domain-error';
import { LocalOcrProcessingError, LocalOcrUnavailableError } from '@/features/pb/services/local-ocr.service';

export const runtime = 'nodejs';

function getPdfImportError(error: unknown): string {
  if (error instanceof DomainError) return error.message;
  const name = error instanceof Error ? error.name : '';
  if (name === 'PasswordException') {
    return 'This PDF is password-protected. Export an unlocked copy and try again.';
  }
  if (name === 'InvalidPDFException' || name === 'FormatError') {
    return 'This PDF could not be read. Export a fresh copy and try again; scanned statements also require the local OCR service.';
  }
  return 'The PDF could not be read. Check that it opens normally; scanned statements require the local OCR service.';
}

export const POST = apiRoute('/api/pb/import', 'POST', async (request: Request) => {
  const user = await requireUser();
  const form = await request.formData();
  const file = form.get('file');
  const accountId = form.get('accountId');

  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: 'Choose a PDF file.' }, { status: 400 });
  }
  if (typeof accountId !== 'string' || !accountId) {
    return NextResponse.json({ ok: false, error: 'Choose a bank account.' }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return NextResponse.json({ ok: false, error: 'Only PDF files are supported.' }, { status: 400 });
  }
  if (file.size > 15 * 1024 * 1024) {
    return NextResponse.json({ ok: false, error: 'The PDF must be smaller than 15 MB.' }, { status: 400 });
  }

  try {
    const bytes = await file.arrayBuffer();
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
      return NextResponse.json({ ok: false, error: 'The selected file is not a valid PDF.' }, { status: 400 });
    }
    const result = await importPbPdf(user.id, accountId, file.name, bytes);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof LocalOcrUnavailableError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 503 });
    }
    if (error instanceof LocalOcrProcessingError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 422 });
    }
    unstable_rethrow(error);
    return NextResponse.json(
      { ok: false, error: getPdfImportError(error) },
      { status: 422 },
    );
  }
});
