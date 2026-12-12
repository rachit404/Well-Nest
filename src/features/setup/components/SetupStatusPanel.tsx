import type { DatabaseStatus } from '@/lib/database/mongodb';

type SetupStatusPanelProps = {
  database: DatabaseStatus;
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
        detail: `Records are read from and written to the ${database.databaseName} database.`,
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

export function SetupStatusPanel({ database, authSecretConfigured, storageDriver }: SetupStatusPanelProps) {
  const rows: StatusRow[] = [
    { name: 'Database', ...describeDatabase(database) },
    {
      name: 'Sign-in secret',
      value: authSecretConfigured ? 'Set' : 'Missing',
      detail: authSecretConfigured
        ? 'Sessions can be signed.'
        : 'Set AUTH_SECRET before sign-in is enabled.',
      ready: authSecretConfigured,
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
