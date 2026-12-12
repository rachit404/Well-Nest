import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClassName } from '@/components/ui/button';
import { LOGIN_PATH } from '@/lib/auth/constants';

export const metadata: Metadata = { title: 'Access denied' };

export default function AccessDeniedPage() {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Access denied</h1>
        <p className="text-sm text-muted-foreground">
          This page is only available to the account that owns the records. Sign in with that account to continue.
        </p>
      </div>
      <Link href={LOGIN_PATH} className={buttonClassName({ variant: 'secondary' })}>
        Back to sign in
      </Link>
    </>
  );
}
