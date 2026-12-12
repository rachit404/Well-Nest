'use client';

import { useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import type { ActionResult } from '@/lib/actions/run-action';
import { transactionInputSchema, type TransactionFormValues } from '@/features/finance/schemas/finance.schema';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPES,
  TRANSFER_CATEGORY,
  type TransactionType,
} from '@/features/finance/types/finance.types';

type AccountOption = { id: string; name: string };

type TransactionFormProps = {
  accounts: AccountOption[];
  defaultValues: TransactionFormValues;
  submitLabel: string;
  onSubmit: (values: TransactionFormValues) => Promise<ActionResult>;
  onClose: () => void;
};

export function categoryOptionsFor(type: TransactionType): readonly string[] {
  if (type === 'income') return INCOME_CATEGORIES;
  if (type === 'expense') return EXPENSE_CATEGORIES;
  return [TRANSFER_CATEGORY];
}

export function TransactionForm({ accounts, defaultValues, submitLabel, onSubmit, onClose }: TransactionFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionInputSchema),
    defaultValues,
  });

  const type = useWatch({ control, name: 'type' });
  const isTransfer = type === 'transfer';

  const submit = (values: TransactionFormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await onSubmit(values);
      if (result.ok) {
        onClose();
      } else {
        setServerError(result.error);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="transaction-type" label="Type">
          <SelectInput
            id="transaction-type"
            {...register('type', {
              onChange: (event) => {
                const nextType = event.target.value as TransactionType;
                setValue('category', categoryOptionsFor(nextType)[0] ?? '');
              },
            })}
          >
            {TRANSACTION_TYPES.map((option) => (
              <option key={option} value={option}>
                {TRANSACTION_TYPE_LABELS[option]}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField id="transaction-amount" label="Amount (rupees)" error={errors.amount?.message}>
          <TextInput id="transaction-amount" inputMode="decimal" placeholder="0.00" {...register('amount')} />
        </FormField>

        <FormField id="transaction-date" label="Date" error={errors.occurredOn?.message}>
          <TextInput id="transaction-date" type="date" {...register('occurredOn')} />
        </FormField>

        <FormField id="transaction-account" label={isTransfer ? 'From account' : 'Account'} error={errors.accountId?.message}>
          <SelectInput id="transaction-account" {...register('accountId')}>
            <option value="">Choose an account</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </SelectInput>
        </FormField>

        {isTransfer ? (
          <FormField id="transaction-destination" label="To account" error={errors.destinationAccountId?.message}>
            <SelectInput id="transaction-destination" {...register('destinationAccountId')}>
              <option value="">Choose an account</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </SelectInput>
          </FormField>
        ) : (
          <FormField id="transaction-category" label="Category" error={errors.category?.message}>
            <SelectInput id="transaction-category" {...register('category')}>
              {categoryOptionsFor(type).map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </SelectInput>
          </FormField>
        )}

        <FormField id="transaction-payment" label="Payment method">
          <SelectInput id="transaction-payment" {...register('paymentMethod')}>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField id="transaction-description" label="Note (optional)" error={errors.description?.message}>
          <TextInput id="transaction-description" placeholder="What was it for?" {...register('description')} />
        </FormField>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
