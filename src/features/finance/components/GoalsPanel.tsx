import { DeleteRecordButton } from '@/components/records/delete-record-button';
import { EmptyState } from '@/components/ui/empty-state';
import { ProgressBar } from '@/components/ui/progress-bar';
import { deleteGoalAction } from '@/features/finance/actions';
import { AddToGoalDialog } from '@/features/finance/components/AddToGoalDialog';
import { GoalDialog } from '@/features/finance/components/GoalDialog';
import type { GoalRecord } from '@/features/finance/types/finance.types';
import { formatPaise } from '@/lib/money/inr';
import { formatDateTime, formatIsoDate } from '@/lib/time/zoned-date';

type GoalsPanelProps = {
  goals: GoalRecord[];
  timezone: string;
};

export function GoalsPanel({ goals, timezone }: GoalsPanelProps) {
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
          {goals.map((goal) => {
            const contributions = [...(goal.contributions ?? [])].sort(
              (a, b) => b.addedAt.getTime() - a.addedAt.getTime(),
            );

            return (
              <li key={goal.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{goal.name}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {formatPaise(goal.allocatedPaise)} of {formatPaise(goal.targetPaise)}
                      {goal.targetDate ? `, by ${formatIsoDate(goal.targetDate)}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <AddToGoalDialog goalId={goal.id} goalName={goal.name} />
                    <GoalDialog goal={goal} />
                    <DeleteRecordButton id={goal.id} recordLabel={goal.name} deleteAction={deleteGoalAction} />
                  </div>
                </div>
                <ProgressBar
                  label={`${goal.name} progress`}
                  valuePaise={goal.allocatedPaise}
                  maxPaise={goal.targetPaise}
                />
                {contributions.length > 0 ? (
                  <details className="border-t border-border pt-2.5 text-sm">
                    <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                      Contribution history ({contributions.length})
                    </summary>
                    <ul className="mt-2 flex flex-col divide-y divide-border/70">
                      {contributions.slice(0, 5).map((entry) => (
                        <li key={entry.id} className="flex items-start justify-between gap-3 py-1.5">
                          <div className="min-w-0">
                            <p className="truncate text-foreground">{entry.note || 'Savings added'}</p>
                            <p className="text-xs text-muted-foreground">{formatDateTime(entry.addedAt, timezone)}</p>
                          </div>
                          <span className="shrink-0 font-medium text-success tabular-nums">
                            +{formatPaise(entry.amountPaise)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
