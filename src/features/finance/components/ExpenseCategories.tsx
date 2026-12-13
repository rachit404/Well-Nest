import { formatPaise } from '@/lib/money/inr';

type ExpenseCategoriesProps = {
  categories: { category: string; amountPaise: number }[];
};

export function ExpenseCategories({ categories }: ExpenseCategoriesProps) {
  const total = categories.reduce((sum, item) => sum + item.amountPaise, 0);

  return (
    <section aria-labelledby="expense-categories-heading" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 id="expense-categories-heading" className="font-semibold">Spending by category</h2>
        <p className="text-sm text-muted-foreground">This month · {formatPaise(total)} total</p>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">No expenses recorded this month.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {categories.map(({ category, amountPaise }) => {
            const percentage = total > 0 ? Math.round((amountPaise / total) * 100) : 0;
            return (
              <li key={category} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-3 text-sm">
                  <span>{category}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatPaise(amountPaise)} · {percentage}%
                  </span>
                </div>
                <div
                  aria-label={`${category}: ${percentage}%`}
                  role="img"
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full rounded-full bg-danger" style={{ width: `${percentage}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
