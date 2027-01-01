import { apiRoute } from '@/lib/api/route';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import {
  APP_MODES, MODE_COOKIE, PREFERENCE_COOKIE_MAX_AGE_SECONDS, THEMES, THEME_COOKIE,
} from '@/lib/config/preferences';

const preference = z.discriminatedUnion('key', [
  z.object({ key: z.literal('mode'), value: z.enum(APP_MODES) }),
  z.object({ key: z.literal('theme'), value: z.enum(THEMES) }),
]);

export const POST = apiRoute('/api/preferences', 'POST', async (request: Request) => {
  const origin = request.headers.get('origin');
  if (!origin || URL.parse(origin)?.host !== request.headers.get('host') ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const parsed = preference.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  if (parsed.data.key === 'mode' && !await getCurrentUser()) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { key, value } = parsed.data;
  const response = NextResponse.json({ ok: true, key, value });
  response.cookies.set(key === 'mode' ? MODE_COOKIE : THEME_COOKIE, value, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: PREFERENCE_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
});
