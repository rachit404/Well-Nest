import { z } from 'zod';
import { isValidIsoDate } from '@/lib/time/zoned-date';

const money = z.coerce.number().finite().nonnegative();

export const pbAccountInputSchema = z.object({
  accountName: z.string().trim().min(1, 'Enter an account name.').max(80),
  bankName: z.string().trim().min(1, 'Enter a bank name.').max(80),
  accountNumber: z.string().trim().max(40),
});

export const pbEntryIdsSchema = z
  .array(z.string().trim().min(1).max(64))
  .min(1, 'There are no statement entries to delete.')
  .max(5000, 'Too many entries to delete at once. Narrow the filters and try again.');

export const pbEntryInputSchema = z.object({
  accountId: z.string().min(1, 'Choose an account.'),
  date: z.string().refine(isValidIsoDate, 'Enter a valid date.'),
  chequeNo: z.string().trim().max(40),
  bankName: z.string().trim().max(80),
  particulars: z.string().trim().max(240),
  withdrawals: money,
  deposits: money,
  drCr: z.enum(['DR', 'CR']),
  balance: z.coerce.number().finite(),
  amount: money,
  tds: money,
  netAmount: money,
  sourceFileName: z.string().trim().max(240).nullable(),
  sourcePage: z.number().int().positive().nullable(),
});

const currency = z.number().finite().min(-1e12).max(1e12).multipleOf(0.01);
export const reviewBatchSchema = z.strictObject({
  accountId: z.string().min(1).max(64),
  batchId: z.uuid(),
  keepMatches: z.boolean(),
  rows: z.array(z.strictObject({
    rowId: z.uuid(),
    date: pbEntryInputSchema.shape.date,
    particulars: pbEntryInputSchema.shape.particulars.min(1),
    chequeNo: pbEntryInputSchema.shape.chequeNo,
    drCr: pbEntryInputSchema.shape.drCr,
    amount: currency.positive(),
    balance: currency,
    tds: currency.nonnegative(),
    sourcePage: pbEntryInputSchema.shape.sourcePage,
  })).min(1).max(10000),
});
