import type { DatabaseStatus } from '@/lib/database/mongodb';

type SetupStatusPanelProps = {
  database: DatabaseStatus;
  nodeEnv: 'development' | 'test' | 'production';
  authSecretConfigured: boolean;
  storageDriver: string;
};

type StatusRow = {
  name: string;
  value: string;
  detail: string;
  ready: boolean;
};

function describeDatabase(database: DatabaseStatus): Omit<StatusRow, 'name'> {
  switch (database.state) {
    case 'connected':
      return {
        value: 'Connected',
        detail: `PB statements and user accounts use ${database.databaseName}. Finance, tasks and wardrobe are still local-only.`,
        ready: true,
      };
    case 'unavailable':
      return {
        value: 'Unavailable',
        detail: 'WellNest could not reach MongoDB. Check the connection string, credentials and network access.',
        ready: false,
      };
    case 'not-configured':
      return {
        value: 'Not configured',
        detail: 'Nothing is saved yet. Add MONGODB_URI to enable records.',
        ready: false,
      };
  }
}

export function SetupStatusPanel({ database, nodeEnv, authSecretConfigured, storageDriver }: SetupStatusPanelProps) {
  const developmentSecretFallback = nodeEnv !== 'production' && !authSecretConfigured;
  const rows: StatusRow[] = [
    { name: 'Database', ...describeDatabase(database) },
    {
      name: 'Sign-in secret',
      value: authSecretConfigured ? 'Configured' : developmentSecretFallback ? 'Temporary development key' : 'Missing',
      detail: authSecretConfigured
        ? 'Sessions are signed with the configured secret.'
        : developmentSecretFallback
          ? 'Sign-in uses an ephemeral key; sessions reset after a server restart. Set AUTH_SECRET to keep them stable.'
          : 'Set AUTH_SECRET before sign-in is enabled.',
      ready: authSecretConfigured || developmentSecretFallback,
    },
    {
      name: 'File storage',
      value: storageDriver === 'local' ? 'Local disk' : storageDriver,
      detail: 'Used for wardrobe photos. Local disk does not persist on Vercel.',
      ready: true,
    },
  ];

  return (
    <section aria-labelledby="setup-status-heading" className="flex flex-col gap-4">
      <h2 id="setup-status-heading" className="text-lg font-medium">
        Setup status
      </h2>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {rows.map((row) => (
          <li key={row.name} className="grid gap-1 px-4 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
            <p className="font-medium">{row.name}</p>
            <div className="flex flex-col gap-1">
              <p className={row.ready ? 'font-medium text-accent' : 'font-medium text-muted-foreground'}>
                {row.value}
              </p>
              <p className="text-sm text-muted-foreground">{row.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
