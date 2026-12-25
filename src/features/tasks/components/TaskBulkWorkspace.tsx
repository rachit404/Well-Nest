'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { completeSelectedTasksAction, deleteSelectedTasksAction } from '@/features/tasks/actions';
import { cx } from '@/lib/utils/cx';

export type SelectableTaskItem = {
  id: string;
  name: string;
  completed: boolean;
  node: ReactNode;
};

type TaskBulkWorkspaceProps = {
  items: SelectableTaskItem[];
  view: 'cards' | 'list';
};

export function TaskBulkWorkspace({ items, view }: TaskBulkWorkspaceProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const validIds = new Set(items.map((item) => item.id));
  const activeSelected = selected.filter((id) => validIds.has(id));
  const selectedOpenCount = items.filter((item) => activeSelected.includes(item.id) && !item.completed).length;
  const allSelected = items.length > 0 && activeSelected.length === items.length;

  const toggle = (id: string) => {
    setError(null);
    setMessage(null);
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  const toggleAll = () => {
    setError(null);
    setMessage(null);
    setSelected(allSelected ? [] : items.map((item) => item.id));
  };

  const completeSelected = () => {
    const ids = items.filter((item) => activeSelected.includes(item.id) && !item.completed).map((item) => item.id);
    if (ids.length === 0) return;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await completeSelectedTasksAction(ids);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSelected([]);
      setMessage(`Marked ${ids.length} task${ids.length === 1 ? '' : 's'} completed.`);
    });
  };

  const deleteSelected = async (): Promise<string | null> => {
    setError(null);
    setMessage(null);
    const result = await deleteSelectedTasksAction(activeSelected);
    if (!result.ok) return result.error;
    const count = activeSelected.length;
    setSelected([]);
    setMessage(`Deleted ${count} task${count === 1 ? '' : 's'}.`);
    return null;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm">
        <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleAll}
            disabled={isPending}
            className="size-4 accent-accent"
          />
          {activeSelected.length > 0 ? `${activeSelected.length} selected` : `Select all (${items.length})`}
        </label>

        {activeSelected.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isPending || selectedOpenCount === 0}
              onClick={completeSelected}
            >
              {isPending ? 'Updating…' : `Complete (${selectedOpenCount})`}
            </Button>
            <ConfirmationDialog
              triggerLabel={`Delete (${activeSelected.length})`}
              title={`Delete ${activeSelected.length} selected task${activeSelected.length === 1 ? '' : 's'}?`}
              description="This permanently removes the selected tasks. You cannot undo this action."
              confirmLabel="Delete tasks"
              onConfirm={deleteSelected}
            />
            <Button type="button" variant="ghost" size="sm" disabled={isPending} onClick={() => setSelected([])}>
              Clear
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Use checkboxes for bulk complete or delete.</span>
        )}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <p role="status" className="text-sm text-success">{message}</p> : null}

      <ul
        aria-label="Tasks"
        className={cx(
          view === 'list'
            ? 'overflow-hidden rounded-lg border border-border bg-surface'
            : 'flex flex-col gap-3',
        )}
      >
        {items.map((item) => {
          const isChecked = activeSelected.includes(item.id);
          return (
            <li
              key={item.id}
              className={cx(
                'flex min-w-0 gap-3',
                view === 'list'
                  ? 'items-center border-b border-border px-4 last:border-0'
                  : 'items-start',
              )}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggle(item.id)}
                disabled={isPending}
                aria-label={`Select task ${item.name}`}
                className={cx('size-4 shrink-0 accent-accent', view === 'cards' && 'mt-5')}
              />
              <ul className="min-w-0 flex-1">{item.node}</ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
