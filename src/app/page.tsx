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
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-10 px-6 py-16">
      <header className="flex flex-col gap-3">
        {isSetupMode ? <p className="text-sm font-medium text-accent">Setup mode</p> : null}
        <h1 className="text-3xl font-semibold tracking-tight">{APP_NAME}</h1>
        <p className="max-w-prose text-muted-foreground">
          Finances, wardrobe and one-time tasks in one place. Nothing is shown or saved until it comes from your
          own database.
        </p>
      </header>
      <SetupStatusPanel
        database={database}
        authSecretConfigured={setup.authSecretConfigured}
        storageDriver={setup.storageDriver}
      />
    </main>
  );
}
