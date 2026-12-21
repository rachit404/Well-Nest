'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { PasswordInput } from '@/features/auth/components/PasswordInput';
import { changePasswordAction, updateUsernameAction } from '@/features/settings/actions';

type AccountSettingsFormProps = {
  username: string;
};

export function AccountSettingsForm({ username }: AccountSettingsFormProps) {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <dl className="grid gap-1">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Username</dt>
          <dd className="font-semibold">{username}</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <ActionDialog
            triggerLabel="Edit profile"
            title="Edit username"
            description="Confirm your current password before changing your username."
          >
            {(close) => (
              <UsernameForm
                username={username}
                onClose={close}
                onSaved={() => {
                  setNotice('Username updated.');
                  close();
                }}
              />
            )}
          </ActionDialog>
          <ActionDialog
            triggerLabel="Reset password"
            title="Reset password"
            description="Verify your current password, then choose a new password."
          >
            {(close) => (
              <PasswordForm
                onClose={close}
                onSaved={() => {
                  setNotice('Password updated.');
                  close();
                }}
              />
            )}
          </ActionDialog>
        </div>
      </div>
    </div>
  );
}

function UsernameForm({
  username,
  onClose,
  onSaved,
}: {
  username: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await updateUsernameAction({
        username: String(form.get('username') ?? ''),
        currentPassword: String(form.get('currentPassword') ?? ''),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="account-username">
        Username
        <TextInput id="account-username" name="username" defaultValue={username} required autoComplete="username" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="username-current-password">
        Current password
        <PasswordInput id="username-current-password" name="currentPassword" required autoComplete="current-password" />
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isPending}>{isPending ? 'Saving…' : 'Save changes'}</Button>
      </div>
    </form>
  );
}

function PasswordForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await changePasswordAction({
        currentPassword: String(form.get('currentPassword') ?? ''),
        newPassword: String(form.get('newPassword') ?? ''),
        confirmPassword: String(form.get('confirmPassword') ?? ''),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="password-current">
        Current password
        <PasswordInput id="password-current" name="currentPassword" required autoComplete="current-password" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="password-new">
        New password
        <PasswordInput id="password-new" name="newPassword" minLength={8} required autoComplete="new-password" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="password-confirm">
        Confirm new password
        <PasswordInput id="password-confirm" name="confirmPassword" minLength={8} required autoComplete="new-password" />
      </label>
      <p className="text-xs text-muted-foreground">Use at least 8 characters. Passwords are never shown or stored in plain text.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isPending}>{isPending ? 'Updating…' : 'Update password'}</Button>
      </div>
    </form>
  );
}
