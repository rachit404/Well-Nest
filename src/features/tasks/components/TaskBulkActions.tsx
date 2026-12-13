'use client';

import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { completeSelectedTasksAction } from '@/features/tasks/actions';

type TaskBulkActionsProps = {
  tasks: { id: string; name: string; completed: boolean }[];
};

export function TaskBulkActions({ tasks }: TaskBulkActionsProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const selectable = tasks.filter((task) => !task.completed);

  const toggle = (id: string) => {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
    setError(null);
    setMessage(null);
  };

  const completeSelected = () => {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await completeSelectedTasksAction(selected);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSelected([]);
      setMessage('Selected tasks marked completed.');
    });
  };

  if (selectable.length === 0) return null;

  return (
    <section aria-label="Select tasks for bulk completion" className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Select open tasks to complete together.</p>
        <Button type="button" variant="secondary" disabled={isPending || selected.length === 0} onClick={completeSelected}>
          {isPending ? 'Updating…' : `Complete selected${selected.length ? ` (${selected.length})` : ''}`}
        </Button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {selectable.map((task) => (
          <label key={task.id} className="inline-flex max-w-full items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(task.id)}
              onChange={() => toggle(task.id)}
              disabled={isPending}
              className="size-4 shrink-0 accent-accent"
            />
            <span className="truncate">{task.name}</span>
          </label>
        ))}
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <p role="status" className="text-sm text-success">{message}</p> : null}
    </section>
  );
}
