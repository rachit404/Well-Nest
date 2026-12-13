import Link from 'next/link';
import { Button, buttonClassName } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPES,
} from '@/features/finance/types/finance.types';
import { TRANSACTION_SORTS, type TransactionSort } from '@/features/finance/lib/filters';
import type { TransactionFilters } from '@/features/finance/lib/filters';

type AccountOption = { id: string; name: string };

type FinanceFiltersProps = TransactionFilters & {
  accounts: AccountOption[];
  advanced: boolean;
};

const SORT_LABELS: Record<TransactionSort, string> = {
  'date-desc': 'Newest first',
  'date-asc': 'Oldest first',
  'amount-desc': 'Highest amount',
  'amount-asc': 'Lowest amount',
};

export function FinanceFilters({ month, startDate, endDate, type, accountId, category, query, sort, accounts, advanced }: FinanceFiltersProps) {
  const categories = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

  return (
    <form method="get" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <FormField id="filter-month" label="Month">
        <TextInput id="filter-month" type="month" name="month" defaultValue={month} />
      </FormField>

      {advanced ? (
        <>
          <FormField id="filter-search" label="Search">
            <TextInput id="filter-search" name="q" defaultValue={query} placeholder="Description or category" />
          </FormField>
          <FormField id="filter-from" label="From">
            <TextInput id="filter-from" type="date" name="from" defaultValue={startDate} />
          </FormField>
          <FormField id="filter-to" label="To">
            <TextInput id="filter-to" type="date" name="to" defaultValue={endDate} />
          </FormField>
          <FormField id="filter-type" label="Type">
            <SelectInput id="filter-type" name="type" defaultValue={type}>
              <option value="all">All types</option>
              {TRANSACTION_TYPES.map((option) => (
                <option key={option} value={option}>{TRANSACTION_TYPE_LABELS[option]}</option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="filter-account" label="Account">
            <SelectInput id="filter-account" name="account" defaultValue={accountId}>
              <option value="all">All accounts</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="filter-category" label="Category">
            <SelectInput id="filter-category" name="category" defaultValue={category}>
              <option value="all">All categories</option>
              {categories.map((option) => <option key={option} value={option}>{option}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="filter-sort" label="Sort by">
            <SelectInput id="filter-sort" name="sort" defaultValue={sort}>
              {TRANSACTION_SORTS.map((option) => <option key={option} value={option}>{SORT_LABELS[option]}</option>)}
            </SelectInput>
          </FormField>
        </>
      ) : null}

      <div className="flex items-end gap-2">
        <Button type="submit" variant="secondary">
          Apply
        </Button>
        <Link href="/finances" className={buttonClassName({ variant: 'ghost' })}>
          Reset
        </Link>
      </div>
    </form>
  );
}
