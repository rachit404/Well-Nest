'use client';

import { ActionDialog } from '@/components/ui/action-dialog';
import type { ButtonVariant } from '@/components/ui/button';
import { createTaskAction, updateTaskAction } from '@/features/tasks/actions';
import { TaskForm } from '@/features/tasks/components/TaskForm';
import { emptyTaskFormValues, toTaskFormValues } from '@/features/tasks/lib/form-values';
import type { TaskRecord } from '@/features/tasks/types/task.types';

type TaskDialogProps = {
  task?: TaskRecord;
  triggerLabel: string;
  triggerVariant?: ButtonVariant;
};

export function TaskDialog({ task, triggerLabel, triggerVariant }: TaskDialogProps) {
  const isEditing = task !== undefined;

  return (
    <ActionDialog
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      title={isEditing ? 'Edit task' : 'Add task'}
      description="Tasks marked Not started, In progress or On hold become Delayed after their deadline."
    >
      {(close) => (
        <TaskForm
          defaultValues={task ? toTaskFormValues(task) : emptyTaskFormValues()}
          submitLabel={isEditing ? 'Save changes' : 'Add task'}
          onSubmit={(values) => (task ? updateTaskAction(task.id, values) : createTaskAction(values))}
          onClose={close}
        />
      )}
    </ActionDialog>
  );
}
