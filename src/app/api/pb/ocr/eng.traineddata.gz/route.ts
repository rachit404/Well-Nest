import { apiRoute } from '@/lib/api/route';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Tesseract requests this exact filename. This route serves only the bundled language model.
export const GET = apiRoute('/api/pb/ocr/eng.traineddata.gz', 'GET', async () => {
  const data = await readFile(join(process.cwd(), 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'));
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'application/gzip', 'Cache-Control': 'private, max-age=86400' },
  });
});
