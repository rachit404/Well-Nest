'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { TextInput } from '@/components/ui/form-controls';
import { addToGoalAction } from '@/features/finance/actions';
import type { z } from 'zod';
import { goalSavingsSchema } from '@/features/finance/schemas/finance.schema';

type SavingsFormValues = z.infer<typeof goalSavingsSchema>;

type AddToGoalFormProps = {
  goalId: string;
  onClose: () => void;
};

function AddToGoalForm({ goalId, onClose }: AddToGoalFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SavingsFormValues>({
    resolver: zodResolver(goalSavingsSchema),
    defaultValues: { amount: '', note: '' },
  });

  const submit = (values: SavingsFormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = await addToGoalAction(goalId, values);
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
      <FormField id={`savings-amount-${goalId}`} label="Amount to add (rupees)" error={errors.amount?.message}>
        <TextInput id={`savings-amount-${goalId}`} inputMode="decimal" placeholder="0.00" {...register('amount')} />
      </FormField>
      <FormField id={`savings-note-${goalId}`} label="Note (optional)" error={errors.note?.message}>
        <TextInput id={`savings-note-${goalId}`} placeholder="Monthly transfer" {...register('note')} />
      </FormField>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving...' : 'Add savings'}
        </Button>
      </div>
    </form>
  );
}

type AddToGoalDialogProps = {
  goalId: string;
  goalName: string;
};

export function AddToGoalDialog({ goalId, goalName }: AddToGoalDialogProps) {
  return (
    <ActionDialog triggerLabel="Add savings" title={`Add savings to ${goalName}`}>
      {(close) => <AddToGoalForm goalId={goalId} onClose={close} />}
    </ActionDialog>
  );
}
