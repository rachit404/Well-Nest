import { NextResponse, type NextRequest } from 'next/server';
import { LOGIN_PATH, PUBLIC_AUTH_PATHS, SESSION_COOKIE } from '@/lib/auth/constants';

/**
 * Cheap first line of defence: sends requests without a session cookie to sign-in.
 * Cookie presence is not proof of a valid session, so every page and action
 * still verifies the session on the server with requireUser().
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isPublic = (PUBLIC_AUTH_PATHS as readonly string[]).includes(pathname);

  // The sign-in screen can set a theme. The route checks the session for mode changes.
  const preferences = pathname === '/api/preferences' && request.method === 'POST';
  if (isPublic || preferences || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const loginUrl = new URL(LOGIN_PATH, request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
