import { vi } from 'vitest';

// Route tests must never append synthetic traffic to the user's logs.
vi.mock('server-only', () => ({}));
vi.mock('@/lib/logging/writer', () => ({ writeEvents: vi.fn(async () => true) }));
