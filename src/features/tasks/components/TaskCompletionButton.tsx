'use client';

import { CircleCheck, RotateCcw } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setTaskStatusAction } from '@/features/tasks/actions';
import type { TaskRecord } from '@/features/tasks/types/task.types';

type TaskCompletionButtonProps = {
  taskId: string;
  taskName: string;
  isCompleted: boolean;
};

export function TaskCompletionButton({ taskId, taskName, isCompleted }: TaskCompletionButtonProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const nextStatus: TaskRecord['status'] = isCompleted ? 'not-started' : 'completed';

  const toggle = () => {
    setServerError(null);
    startTransition(async () => {
      const result = await setTaskStatusAction(taskId, nextStatus);
      if (!result.ok) setServerError(result.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="sm"
        onClick={toggle}
        disabled={isPending}
        aria-label={`${isCompleted ? 'Reopen' : 'Mark complete'}: ${taskName}`}
      >
        {isCompleted ? <RotateCcw aria-hidden="true" className="size-4" /> : <CircleCheck aria-hidden="true" className="size-4" />}
        {isPending ? 'Saving...' : isCompleted ? 'Reopen' : 'Mark complete'}
      </Button>
      {serverError ? (
        <p role="alert" className="text-sm text-danger">
          {serverError}
        </p>
      ) : null}
    </div>
  );
}
