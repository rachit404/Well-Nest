'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { SelectInput, TextArea, TextInput } from '@/components/ui/form-controls';
import type { ActionResult } from '@/lib/actions/run-action';
import { taskInputSchema, type TaskFormValues } from '@/features/tasks/schemas/task.schema';
import { MANUAL_TASK_STATUSES, TASK_STATUS_LABELS } from '@/features/tasks/types/task.types';

type TaskFormProps = {
  defaultValues: TaskFormValues;
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => Promise<ActionResult>;
  onClose: () => void;
};

export function TaskForm({ defaultValues, submitLabel, onSubmit, onClose }: TaskFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskInputSchema),
    defaultValues,
  });

  const submit = (values: TaskFormValues) => {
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

      <FormField id="task-name" label="Task" error={errors.name?.message}>
        <TextInput id="task-name" placeholder="Renew car insurance" {...register('name')} />
      </FormField>

      <FormField id="task-summary" label="Summary (optional)" error={errors.summary?.message}>
        <TextInput id="task-summary" placeholder="One line about it" {...register('summary')} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="task-deadline" label="Deadline (optional)" error={errors.deadline?.message}>
          <TextInput id="task-deadline" type="date" {...register('deadline')} />
        </FormField>

        <FormField id="task-status" label="Status">
          <SelectInput id="task-status" {...register('status')}>
            {MANUAL_TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TASK_STATUS_LABELS[status]}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>

      <FormField id="task-description" label="Description (optional)" error={errors.description?.message}>
        <TextArea id="task-description" rows={3} {...register('description')} />
      </FormField>

      <FormField id="task-notes" label="Notes (optional)" error={errors.notes?.message}>
        <TextArea id="task-notes" rows={3} {...register('notes')} />
      </FormField>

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
