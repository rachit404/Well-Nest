import Link from 'next/link';
import { Button, buttonClassName } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { TRANSACTION_TYPE_LABELS, TRANSACTION_TYPES } from '@/features/finance/types/finance.types';
import type { TransactionFilters } from '@/features/finance/lib/filters';

type AccountOption = { id: string; name: string };

type FinanceFiltersProps = TransactionFilters & {
  accounts: AccountOption[];
};

export function FinanceFilters({ month, type, accountId, accounts }: FinanceFiltersProps) {
  return (
    <form method="get" className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <FormField id="filter-month" label="Month">
        <TextInput id="filter-month" type="month" name="month" defaultValue={month} />
      </FormField>

      <FormField id="filter-type" label="Type">
        <SelectInput id="filter-type" name="type" defaultValue={type}>
          <option value="all">All types</option>
          {TRANSACTION_TYPES.map((option) => (
            <option key={option} value={option}>
              {TRANSACTION_TYPE_LABELS[option]}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField id="filter-account" label="Account">
        <SelectInput id="filter-account" name="account" defaultValue={accountId}>
          <option value="all">All accounts</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <div className="flex gap-2">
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
