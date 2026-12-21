import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { safeNextPath } from '@/lib/auth/safe-redirect';

export const metadata: Metadata = { title: 'Sign in' };

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = Array.isArray(params.next) ? params.next[0] : params.next;
  const status = Array.isArray(params.status) ? params.status[0] : params.status;
  const safeNext = safeNextPath(next);
  const credentialQueryKeys = new Set([
    'username',
    'user',
    'password',
    'passwd',
    'pass',
    'pwd',
    'token',
    'access_token',
    'refresh_token',
    'secret',
  ]);
  const hasCredentialQuery = Object.keys(params).some((key) => credentialQueryKeys.has(key.toLowerCase()));

  if (hasCredentialQuery) {
    const cleanParams = new URLSearchParams();
    if (safeNext !== '/') cleanParams.set('next', safeNext);
    if (status === 'database-unavailable') cleanParams.set('status', status);
    const query = cleanParams.toString();
    redirect(query ? `/login?${query}` : '/login');
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted-foreground">Use your WellNest username and password.</p>
      </div>
      <LoginForm
        next={safeNext}
        databaseUnavailable={status === 'database-unavailable'}
      />
    </>
  );
}
