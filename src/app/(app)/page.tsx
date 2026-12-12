import { PageHeader } from '@/components/layout/page-header';
import { SetupStatusPanel } from '@/features/setup/components/SetupStatusPanel';
import { APP_NAME } from '@/lib/config/app';
import { getSetupStatus } from '@/lib/config/env';
import { getDatabaseStatus } from '@/lib/database/mongodb';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const setup = getSetupStatus();
  const database = await getDatabaseStatus();
  const isSetupMode = database.state !== 'connected' || !setup.authSecretConfigured;

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow={isSetupMode ? 'Setup mode' : undefined}
        title={APP_NAME}
        description="Finances, wardrobe and one-time tasks in one place. Nothing is shown or saved until it comes from your own database."
      />
      <SetupStatusPanel
        database={database}
        authSecretConfigured={setup.authSecretConfigured}
        storageDriver={setup.storageDriver}
      />
    </div>
  );
}
