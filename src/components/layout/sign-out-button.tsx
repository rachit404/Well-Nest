'use client';

import { LogOut } from 'lucide-react';
import { logoutAction } from '@/features/auth/actions';

export function SignOutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        aria-label="Sign out"
        title="Sign out"
        className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <LogOut aria-hidden="true" className="size-4" />
      </button>
    </form>
  );
}
