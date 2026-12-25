'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ActionDialog } from '@/components/ui/action-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { TextInput } from '@/components/ui/form-controls';
import { createGoalAction, updateGoalAction } from '@/features/finance/actions';
import type { z } from 'zod';
import { goalInputSchema } from '@/features/finance/schemas/finance.schema';
import type { GoalRecord } from '@/features/finance/types/finance.types';
import { paiseToRupeesInput } from '@/lib/money/inr';

type GoalFormValues = z.infer<typeof goalInputSchema>;

function GoalForm({ goal, onClose }: { goal?: GoalRecord; onClose: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isEditing = Boolean(goal);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalInputSchema),
    defaultValues: goal
      ? {
          name: goal.name,
          target: paiseToRupeesInput(goal.targetPaise),
          targetDate: goal.targetDate ?? '',
        }
      : { name: '', target: '', targetDate: '' },
  });

  const submit = (values: GoalFormValues) => {
    setServerError(null);
    startTransition(async () => {
      const result = goal ? await updateGoalAction(goal.id, values) : await createGoalAction(values);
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
      <FormField id={goal ? `goal-name-${goal.id}` : 'goal-name'} label="Goal" error={errors.name?.message}>
        <TextInput id={goal ? `goal-name-${goal.id}` : 'goal-name'} placeholder="Emergency fund" {...register('name')} />
      </FormField>
      <FormField id={goal ? `goal-target-${goal.id}` : 'goal-target'} label="Target (rupees)" error={errors.target?.message}>
        <TextInput id={goal ? `goal-target-${goal.id}` : 'goal-target'} inputMode="decimal" placeholder="50000" {...register('target')} />
      </FormField>
      <FormField id={goal ? `goal-date-${goal.id}` : 'goal-date'} label="Target date (optional)" error={errors.targetDate?.message}>
        <TextInput id={goal ? `goal-date-${goal.id}` : 'goal-date'} type="date" {...register('targetDate')} />
      </FormField>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving...' : isEditing ? 'Save changes' : 'Add goal'}
        </Button>
      </div>
    </form>
  );
}

type GoalDialogProps = {
  goal?: GoalRecord;
  triggerLabel?: string;
  triggerVariant?: 'primary' | 'secondary' | 'ghost';
};

export function GoalDialog({
  goal,
  triggerLabel = goal ? 'Edit' : 'Add goal',
  triggerVariant = goal ? 'ghost' : 'secondary',
}: GoalDialogProps) {
  return (
    <ActionDialog
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      title={goal ? `Edit ${goal.name}` : 'Add savings goal'}
      description="Set aside a target amount for something specific."
    >
      {(close) => <GoalForm goal={goal} onClose={close} />}
    </ActionDialog>
  );
}
