import { z } from 'zod';

const MAX_PASSWORD_BYTES = 72;

const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,32}$/, 'Use 3 to 32 letters, numbers or underscores.');

const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .refine(
    (value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES,
    'Use 72 bytes or fewer. Shorter passwords are easier to remember.',
  );

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username.').max(64),
  password: z.string().min(1, 'Enter your password.').max(MAX_PASSWORD_BYTES),
});

export const signupSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
});

export const signupFormSchema = signupSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(MAX_PASSWORD_BYTES),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const usernameUpdateSchema = z.object({
  username: usernameSchema,
  currentPassword: z.string().min(1, 'Enter your current password.').max(MAX_PASSWORD_BYTES),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type SignupFormValues = z.infer<typeof signupFormSchema>;
