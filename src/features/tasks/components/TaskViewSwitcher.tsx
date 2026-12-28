'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { setTaskViewAction } from '@/features/settings/actions';
import type { TaskView } from '@/lib/config/preferences';
import { cx } from '@/lib/utils/cx';

type TaskViewSwitcherProps = {
  view: TaskView;
  baseQuery: string;
};

const OPTIONS: readonly { value: TaskView; label: string }[] = [
  { value: 'cards', label: 'Cards' },
  { value: 'list', label: 'Compact list' },
];

export function TaskViewSwitcher({ view, baseQuery }: TaskViewSwitcherProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const selectView = (nextView: TaskView) => {
    const params = new URLSearchParams(baseQuery);
    params.delete('view');
    const query = params.toString();
    const href = `/tasks${query ? `?${query}` : ''}`;

    startTransition(async () => {
      await setTaskViewAction(nextView);
      router.replace(href);
    });
  };

  return (
    <div role="radiogroup" aria-label="Task layout" className="flex items-center justify-end gap-1">
      <span className="mr-2 text-sm text-muted-foreground">View</span>
      {OPTIONS.map((option) => {
        const isCurrent = view === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isCurrent}
            disabled={isPending}
            onClick={() => selectView(option.value)}
            className={cx(
              'min-h-9 cursor-pointer rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60',
              isCurrent ? 'bg-accent-soft font-medium text-accent' : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
