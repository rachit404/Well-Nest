import type { Metadata } from 'next';
import { ModulePlaceholder } from '@/components/layout/module-placeholder';

export const metadata: Metadata = { title: 'Finances' };

export default function FinancesPage() {
  return (
    <ModulePlaceholder
      title="Finances"
      description="Accounts, transactions, transfers and savings goals."
      milestone="Arrives in Milestone 4."
    />
  );
}
