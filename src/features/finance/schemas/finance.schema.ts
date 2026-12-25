import { z } from 'zod';
import { isValidIsoDate } from '@/lib/time/zoned-date';
import { ACCOUNT_KINDS, PAYMENT_METHODS, TRANSACTION_TYPES } from '@/features/finance/types/finance.types';

const isoDate = z.string().refine(isValidIsoDate, 'Enter a valid date.');
const amountText = z.string().trim().min(1, 'Enter an amount.').max(16, 'That amount is too long.');

export const accountInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter an account name.').max(60, 'Keep the name under 60 characters.'),
  kind: z.enum(ACCOUNT_KINDS),
  openingBalance: z.string().trim().max(16, 'That amount is too long.'),
});

export const transactionInputSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amount: amountText,
  occurredOn: isoDate,
  category: z.string().trim().max(40),
  accountId: z.string().min(1, 'Choose an account.'),
  destinationAccountId: z.string().trim(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  description: z.string().trim().max(120, 'Keep the note under 120 characters.'),
});

export type TransactionFormValues = z.infer<typeof transactionInputSchema>;

export const goalInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a goal name.').max(60, 'Keep the name under 60 characters.'),
  target: amountText,
  targetDate: z.string().trim().refine((value) => value === '' || isValidIsoDate(value), 'Enter a valid date.'),
});

export const goalSavingsSchema = z.object({
  amount: amountText,
  note: z.string().trim().max(120, 'Keep the note under 120 characters.').optional(),
});
