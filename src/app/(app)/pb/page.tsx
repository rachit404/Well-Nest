import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { PbWorkspace } from '@/features/pb/components/PbWorkspace';
import { listDeletedPbAccounts, listPbAccounts, listPbEntries } from '@/features/pb/services/pb.service';
import { requireUser } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'PassBook',
};

export default async function PbPage() {
  const user = await requireUser();
  const [accounts, deletedAccounts, entries] = await Promise.all([
    listPbAccounts(user.id),
    listDeletedPbAccounts(user.id),
    listPbEntries(user.id),
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader
        title="PassBook"
        description="Upload and manage bank statement entries across multiple bank accounts."
        descriptionMode="hover"
      />
      <PbWorkspace accounts={accounts} deletedAccounts={deletedAccounts} entries={entries} />
    </div>
  );
}
