'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { FormField } from '@/components/ui/form-field';
import { changePasswordAction, updateUsernameAction } from '@/features/settings/actions';

type AccountSettingsFormProps = {
  username: string;
};

export function AccountSettingsForm({ username }: AccountSettingsFormProps) {
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameMessage, setUsernameMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateUsername = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setUsernameError(null);
    setUsernameMessage(null);
    startTransition(async () => {
      const result = await updateUsernameAction({
        username: String(form.get('username') ?? ''),
        currentPassword: String(form.get('currentPassword') ?? ''),
      });
      if (!result.ok) {
        setUsernameError(result.error);
        return;
      }
      setUsernameMessage('Username updated.');
      formElement.reset();
    });
  };

  const updatePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setPasswordError(null);
    setPasswordMessage(null);
    startTransition(async () => {
      const result = await changePasswordAction({
        currentPassword: String(form.get('currentPassword') ?? ''),
        newPassword: String(form.get('newPassword') ?? ''),
        confirmPassword: String(form.get('confirmPassword') ?? ''),
      });
      if (!result.ok) {
        setPasswordError(result.error);
        return;
      }
      setPasswordMessage('Password updated.');
      formElement.reset();
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={updateUsername} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <div>
          <h3 className="font-medium">Username</h3>
          <p className="text-sm text-muted-foreground">Confirm your password to change your username.</p>
        </div>
        {usernameError ? <Alert tone="error">{usernameError}</Alert> : null}
        {usernameMessage ? <Alert tone="success">{usernameMessage}</Alert> : null}
        <FormField id="account-username" label="Username">
          <TextInput id="account-username" name="username" defaultValue={username} required autoComplete="username" />
        </FormField>
        <FormField id="username-current-password" label="Current password">
          <TextInput id="username-current-password" name="currentPassword" type="password" required autoComplete="current-password" />
        </FormField>
        <Button type="submit" variant="secondary" disabled={isPending}>{isPending ? 'Saving…' : 'Update username'}</Button>
      </form>

      <form onSubmit={updatePassword} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <div>
          <h3 className="font-medium">Password</h3>
          <p className="text-sm text-muted-foreground">Use at least 8 characters. Passwords are never displayed.</p>
        </div>
        {passwordError ? <Alert tone="error">{passwordError}</Alert> : null}
        {passwordMessage ? <Alert tone="success">{passwordMessage}</Alert> : null}
        <FormField id="password-current" label="Current password">
          <TextInput id="password-current" name="currentPassword" type="password" required autoComplete="current-password" />
        </FormField>
        <FormField id="password-new" label="New password">
          <TextInput id="password-new" name="newPassword" type="password" minLength={8} required autoComplete="new-password" />
        </FormField>
        <FormField id="password-confirm" label="Confirm new password">
          <TextInput id="password-confirm" name="confirmPassword" type="password" minLength={8} required autoComplete="new-password" />
        </FormField>
        <Button type="submit" variant="secondary" disabled={isPending}>{isPending ? 'Saving…' : 'Change password'}</Button>
      </form>
    </div>
  );
}
