import { expect, it } from 'vitest';
import { gunzipSync } from 'node:zlib';
import { GET } from './route';

it('serves the bundled English model without a statement or external service', async () => {
  const response = await GET();
  expect(response.headers.get('Content-Type')).toBe('application/gzip');
  expect(gunzipSync(new Uint8Array(await response.arrayBuffer())).length).toBeGreaterThan(1_000_000);
});
