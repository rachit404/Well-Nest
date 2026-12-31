import './passbook.css';
import type { Metadata } from 'next';
import { PbDisplay } from '@/features/pb/components/PbDisplay';
import { PbWorkspace } from '@/features/pb/components/PbWorkspace';
import { listDeletedPbAccounts, listPbAccounts, listPbEntries } from '@/features/pb/services/pb.service';
import { requireUser } from '@/lib/auth/session';
import { getDisplayPreferences } from '@/lib/preferences/display';

export const metadata: Metadata = {
  title: 'PassBook',
};

export default async function PbPage() {
  const user = await requireUser();
  const { mode } = await getDisplayPreferences();
  const [accounts, deletedAccounts, entries] = await Promise.all([
    listPbAccounts(user.id),
    listDeletedPbAccounts(user.id),
    listPbEntries(user.id),
  ]);

  return (
    <PbDisplay>
      <PbWorkspace
        accounts={accounts}
        deletedAccounts={deletedAccounts}
        entries={entries}
        advanced={mode === 'advanced'}
      />
    </PbDisplay>
  );
}
