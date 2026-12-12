'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/ui/form-controls';
import { describedBy, FormField } from '@/components/ui/form-field';
import { LOGIN_PATH } from '@/lib/auth/constants';
import { signupAction } from '../actions';
import { signupFormSchema, type SignupFormValues } from '../schemas/auth.schema';
import { PasswordInput } from './PasswordInput';

export function SignupForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: { username: '', password: '', confirmPassword: '' },
  });

  const onSubmit = ({ username, password }: SignupFormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await signupAction({ username, password });
      if (!result.ok) setServerError(result.error);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {serverError ? <Alert>{serverError}</Alert> : null}

      <FormField
        id="signup-username"
        label="Username"
        hint="3 to 32 letters, numbers or underscores."
        error={errors.username?.message}
      >
        <TextInput
          id="signup-username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(errors.username)}
          aria-describedby={describedBy('signup-username', errors.username?.message, 'hint')}
          {...register('username')}
        />
      </FormField>

      <FormField
        id="signup-password"
        label="Password"
        hint="At least 8 characters."
        error={errors.password?.message}
      >
        <PasswordInput
          id="signup-password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={describedBy('signup-password', errors.password?.message, 'hint')}
          {...register('password')}
        />
      </FormField>

      <FormField id="signup-confirm" label="Confirm password" error={errors.confirmPassword?.message}>
        <PasswordInput
          id="signup-confirm"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={describedBy('signup-confirm', errors.confirmPassword?.message)}
          {...register('confirmPassword')}
        />
      </FormField>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? 'Creating account...' : 'Create account'}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href={LOGIN_PATH} className="font-medium text-accent underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
