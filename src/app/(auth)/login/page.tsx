import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { getDemoCredentialsForDisplay } from '@/features/auth/demo-account';
import { safeNextPath } from '@/lib/auth/safe-redirect';

export const metadata: Metadata = { title: 'Sign in' };

type LoginPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next } = await searchParams;

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted-foreground">Use your WellNest username and password.</p>
      </div>
      <LoginForm next={safeNextPath(Array.isArray(next) ? next[0] : next)} demoCredentials={getDemoCredentialsForDisplay()} />
    </>
  );
}
