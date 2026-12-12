# Environment setup

WellNest reads all server configuration in one place: `src/lib/config/env.ts`. Nothing else reads `process.env` for server settings.

## Files

| File | Purpose | Committed |
| --- | --- | --- |
| `.env.example` | Placeholder template with every variable | Yes |
| `.env.development.local` | Your local development values | No (ignored) |
| Vercel project settings | Production and preview values | No |

Copy `.env.example` to `.env.development.local` and fill in the values you have. Next.js loads that file automatically on `npm run dev`.

## Variables

| Variable | Required | Visibility | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Set by Next.js | Server | `development`, `test` or `production`. |
| `NEXT_PUBLIC_APP_NAME` | No | Public | Display name. Defaults to `WellNest`. |
| `APP_URL` | No | Server | Public base URL of the app, for example `http://localhost:3000`. |
| `MONGODB_URI` | For persistence | Server | MongoDB Atlas connection string. Empty means not configured. |
| `MONGODB_DB_NAME` | No | Server | Database name. Defaults to `wellnest`. |
| `AUTH_SECRET` | For sign-in | Server | Secret for session signing. At least 32 characters. |
| `SESSION_MAX_AGE_DAYS` | No | Server | Session lifetime in days, 1 to 90. Defaults to `7`. |
| `STORAGE_DRIVER` | No | Server | Image storage driver. Only `local` is available now. |
| `LOCAL_STORAGE_PATH` | No | Server | Folder for local image files. Defaults to `./storage`. |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` | No | Server | Reserved for the optional wardrobe AI feature. Unused until that milestone. |

Only `NEXT_PUBLIC_*` variables reach the browser. Never add a secret with that prefix.

## Behaviour when values are missing

- **MONGODB_URI empty in development:** the app loads in setup mode. Persistence-dependent features are disabled and no data is faked or stored in the browser.
- **MONGODB_URI empty in production:** database operations fail with a clear configuration error.
- **AUTH_SECRET missing:** the setup page reports it. Sign-in will refuse to run until it is set.
- **Invalid value:** the server reports the names of the invalid variables. It never prints the values.

## Development and production

| | Development | Production (Vercel) |
| --- | --- | --- |
| Source of values | `.env.development.local` | Vercel project environment variables |
| `STORAGE_DRIVER` | `local` | `local` until a persistent driver is added |
| Database | Atlas cluster, can be a separate dev cluster or database name | Separate Atlas cluster or database name |
| `AUTH_SECRET` | Generated for this machine | Generated separately; never reuse the development value |

Generate a secret with:

```bash
openssl rand -base64 32
```

Set `APP_URL` to the public URL in production. Keep development and production databases separate so test data never reaches real records.
