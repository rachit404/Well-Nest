import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { EmptyState } from '@/components/ui/empty-state';
import { ProgressBar } from '@/components/ui/progress-bar';
import { deleteGoalAction } from '@/features/finance/actions';
import { AddToGoalDialog } from '@/features/finance/components/AddToGoalDialog';
import { GoalDialog } from '@/features/finance/components/GoalDialog';
import type { GoalRecord } from '@/features/finance/types/finance.types';
import { formatPaise } from '@/lib/money/inr';
import { formatIsoDate } from '@/lib/time/zoned-date';

type GoalsPanelProps = {
  goals: GoalRecord[];
};

export function GoalsPanel({ goals }: GoalsPanelProps) {
  return (
    <section aria-labelledby="goals-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="goals-heading" className="text-lg font-semibold tracking-tight">
          Savings goals
        </h2>
        <GoalDialog />
      </div>

      {goals.length === 0 ? (
        <EmptyState title="No goals yet" description="Add a goal to track money set aside for something specific." />
      ) : (
        <ul className="flex flex-col gap-3">
          {goals.map((goal) => (
            <li key={goal.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{goal.name}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {formatPaise(goal.allocatedPaise)} of {formatPaise(goal.targetPaise)}
                    {goal.targetDate ? `, by ${formatIsoDate(goal.targetDate)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <AddToGoalDialog goalId={goal.id} goalName={goal.name} />
                  <DeleteRecordButton id={goal.id} recordLabel={goal.name} deleteAction={deleteGoalAction} />
                </div>
              </div>
              <ProgressBar
                label={`${goal.name} progress`}
                valuePaise={goal.allocatedPaise}
                maxPaise={goal.targetPaise}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
