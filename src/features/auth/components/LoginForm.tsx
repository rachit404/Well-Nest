'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, FormField } from '@/components/ui/form-field';
import { TextInput } from '@/components/ui/form-controls';
import { SIGNUP_PATH } from '@/lib/auth/constants';
import { loginAction } from '../actions';
import { loginSchema, type LoginFormValues } from '../schemas/auth.schema';
import { PasswordInput } from './PasswordInput';

type LoginFormProps = {
  next: string;
  demoCredentials: { username: string; password: string } | null;
};

export function LoginForm({ next, demoCredentials }: LoginFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = (values: LoginFormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await loginAction({ ...values, next });
      if (!result.ok) setServerError(result.error);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <FormField id="login-username" label="Username" error={errors.username?.message}>
        <TextInput
          id="login-username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(errors.username)}
          aria-describedby={describedBy('login-username', errors.username?.message)}
          {...register('username')}
        />
      </FormField>

      <FormField id="login-password" label="Password" error={errors.password?.message}>
        <PasswordInput
          id="login-password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={describedBy('login-password', errors.password?.message)}
          {...register('password')}
        />
      </FormField>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Signing in...' : 'Sign in'}
      </Button>

      {demoCredentials ? (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
          Placeholder account: <span className="font-mono text-foreground">{demoCredentials.username}</span> /{' '}
          <span className="font-mono text-foreground">{demoCredentials.password}</span>
        </p>
      ) : null}

      <p className="text-center text-sm text-muted-foreground">
        New to WellNest?{' '}
        <Link href={SIGNUP_PATH} className="font-medium text-accent underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
