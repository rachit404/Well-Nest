# Database

WellNest stores all data in a single MongoDB database through Mongoose. This document
describes the models, the access rules, and the development fallback. For setup steps see
[docs/MONGODB_SETUP.md](./MONGODB_SETUP.md); for the layer rules see
[docs/ARCHITECTURE.md](./ARCHITECTURE.md).

## Connection

- Configured with `MONGODB_URI` and `MONGODB_DB_NAME` (default `wellnest`); validated in
  `src/lib/config/env.ts`.
- `connectToDatabase()` in `src/lib/database/mongodb.ts` opens one cached connection
  (`maxPoolSize: 5`, `serverSelectionTimeoutMS: 5000`, `bufferCommands: false`). The cache
  lives on `globalThis` so it survives Next.js hot reloads and warm serverless invocations.
- Connection failures surface as `DatabaseNotConfiguredError` (no URI) or
  `DatabaseUnavailableError` (unreachable). Neither message exposes the URI or driver detail;
  errors are logged by name only.
- `getDatabaseStatus()` reports `not-configured | connected | unavailable` for the setup UI.

## Access rules

- Repositories are the only code below the service layer that reads or writes MongoDB.
- Every user-owned query takes a `userId` argument and filters on it, so one user can never
  read or mutate another user's rows.
- Services validate input (zod), apply business rules, and throw `DomainError`; they never
  import Mongoose.

## Models

Model name is the string passed to `mongoose.model(...)`; the collection defaults to the
lower-cased, pluralised model name.

| Model | Feature | Id strategy | Notable fields / indexes |
| --- | --- | --- | --- |
| `WellNestUser` | auth | app uuid in `id` (unique) | `username` unique + lowercased, `passwordHash`, `timezone` |
| `WellNestSession` | auth | `_id` = HMAC-SHA256 of the session token | `userId` (index), `expiresAt` (index) |
| `WellNestAccount` | finance | app uuid in `id` (unique) | `kind`, `openingBalancePaise`; `userId` index |
| `WellNestTransaction` | finance | app uuid in `id` (unique) | `type`, `amountPaise`, `occurredOn` (index); compound `{ userId, occurredOn: -1 }` |
| `WellNestGoal` | finance | app uuid in `id` (unique) | embedded `contributions[]` |
| `WellNestTransactionImport` | finance | app uuid in `id` (unique) | import batch summary |
| `WellNestTask` | tasks | app uuid in `id` (unique) | `status`, `statusSource`, `deadline`; compound `{ userId, deadline }` |
| `WellNestClothingItem` | wardrobe | app uuid in `id` (unique) | `category`, `photoKey`, `occasion`, `season` |
| `WellNestOutfit` | wardrobe | app uuid in `id` (unique) | `itemIds[]`, `favourite` |
| `PbAccount` | passbook | Mongo `_id` (exposed as `id`) | `purgeAt`; `userId` index; TTL index `pb_account_purge_ttl` |
| `PbEntry` | passbook | Mongo `_id` (exposed as `id`) | `accountId`/`date`/`duplicateKey` indexes; `isOverlap`; TTL index `pb_entry_purge_ttl` |

Two id strategies exist for historical reasons: most features generate a uuid in the service
and store it as `id`, while PassBook uses the Mongo `_id` and maps it to `id` on read.

## Deletion and retention

- Finance, tasks, and wardrobe rows are hard-deleted.
- PassBook accounts use a **14-day soft-delete window**: `scheduleAccountDeletion` sets
  `purgeAt = now + 14 days` on the account and its entries, hiding them from active queries
  but allowing `restoreAccount` until the window closes. A MongoDB TTL index
  (`expireAfterSeconds: 0`) removes the documents once `purgeAt` passes.

## Development fallback (no `MONGODB_URI`)

When `MONGODB_URI` is unset, every repository falls back to the in-memory
`src/lib/placeholder/store.ts` store instead of Mongo. This keeps local development and the
test suite working without a database:

- Data resets when the dev server restarts.
- The store is shared per process; each user's rows are still filtered by `userId`.
- Production requires `MONGODB_URI`; the placeholder path is development-only.

Because both backends live behind the repository interface, services, actions, route
handlers, and pages are identical in either mode.
