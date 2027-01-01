import { ActivitySettings } from '@/components/layout/activity';
import type { Metadata } from 'next';
import { ModeSwitcher } from '@/components/layout/mode-switcher';
import { PageHeader } from '@/components/layout/page-header';
import { ThemeSelector } from '@/components/layout/theme-selector';
import { Button } from '@/components/ui/button';
import { AccountSettingsForm } from '@/features/settings/components/AccountSettingsForm';
import { logoutAction } from '@/features/auth/actions';
import { SetupStatusPanel } from '@/features/setup/components/SetupStatusPanel';
import { TimezoneForm } from '@/features/settings/components/TimezoneForm';
import { requireUser } from '@/lib/auth/session';
import { getSetupStatus } from '@/lib/config/env';
import { getDatabaseStatus } from '@/lib/database/mongodb';
import { getDisplayPreferences } from '@/lib/preferences/display';

export const metadata: Metadata = {
  title: 'Settings',
};

export default async function SettingsPage() {
  const user = await requireUser();
  const { theme, mode } = await getDisplayPreferences();
  const database = await getDatabaseStatus();
  const { authSecretConfigured, nodeEnv, storageDriver } = getSetupStatus();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Settings" description="Display, time zone, account and setup." />

      <section aria-labelledby="account-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="account-heading" className="text-lg font-semibold">Account details</h2>
            <p className="mt-1 text-sm text-muted-foreground">Signed in as <span className="font-medium text-foreground">{user.username}</span></p>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="secondary" size="sm">
              Sign out
            </Button>
          </form>
        </div>
        <AccountSettingsForm username={user.username} />
      </section>

      <section aria-labelledby="display-heading" className="flex flex-col gap-4">
        <h2 id="display-heading" className="text-xl font-medium">
          Display
        </h2>
        <div className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-5">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Color theme</p>
            <ThemeSelector theme={theme} />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Mode</p>
            <ModeSwitcher mode={mode} />
          </div>
        </div>
      </section>

      <section aria-labelledby="timezone-heading" className="flex flex-col gap-4">
        <h2 id="timezone-heading" className="text-xl font-medium">
          Time zone
        </h2>
        <TimezoneForm timezone={user.timezone} />
      </section>

      <section aria-labelledby="data-heading" className="flex flex-col gap-4">
        <h2 id="data-heading" className="text-xl font-medium">Your data</h2>
        <ActivitySettings />
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5">
          <div>
            <p className="font-medium">Download a JSON export</p>
            <p className="text-sm text-muted-foreground">Includes your account settings and records; excludes passwords and session tokens.</p>
          </div>
          <a href="/api/export" download className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            Export my data
          </a>
        </div>
      </section>

      <section aria-labelledby="setup-heading" className="flex flex-col gap-4">
        <h2 id="setup-heading" className="text-xl font-medium">
          Setup status
        </h2>
        <SetupStatusPanel database={database} nodeEnv={nodeEnv} authSecretConfigured={authSecretConfigured} storageDriver={storageDriver} />
      </section>
    </div>
  );
}
