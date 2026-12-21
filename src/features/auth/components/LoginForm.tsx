'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  databaseUnavailable: boolean;
};

export function LoginForm({ next, databaseUnavailable }: LoginFormProps) {
  const router = useRouter();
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
      try {
        const result = await loginAction({ ...values, next });
        if (!result.ok) setServerError(result.error);
        else router.replace(result.redirectTo);
      } catch (error) {
        console.error(
          '[WellNest] Sign-in request failed:',
          error instanceof Error ? error.name : 'unknown error',
        );
        setServerError('Sign-in could not be completed. Refresh the page and try again.');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {databaseUnavailable ? (
        <Alert>
          WellNest cannot reach MongoDB Atlas right now. Check your Atlas IP access list and cluster availability, then try again.
        </Alert>
      ) : null}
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

      <p className="text-center text-sm text-muted-foreground">
        New to WellNest?{' '}
        <Link href={SIGNUP_PATH} className="font-medium text-accent underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
