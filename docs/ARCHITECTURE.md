# Architecture

## Principles

- Server Components by default. Client Components only where interaction needs them.
- Database access and authorization happen on the server only.
- Business logic lives in services. Route handlers and server actions call services and do not touch Mongoose.
- Repositories are the only code that queries MongoDB. Every user-owned query takes a `userId` argument (enforced from Milestone 3).
- Server configuration is read once, in `src/lib/config/env.ts`.

## Layers

```text
UI (app/, features/*/components)
  -> services (validation, business rules, authorization)
    -> repositories (Mongoose queries, always scoped by userId)
      -> models (schemas, indexes)
```

## Folders

```text
src/
  app/                 routes, layouts, global styles
  components/ui        generic primitives (no business logic)
  components/layout    application shell (later milestone)
  features/<feature>/  components, services, repositories, schemas, types
  lib/config           env validation and public settings
  lib/database         MongoDB connection and status
  lib/auth, storage, security, validation   later milestones
docs/                  project documentation
```

## Milestones

| Milestone | Scope | Status |
| --- | --- | --- |
| 1. Foundation | Scaffold, env validation, MongoDB connection and setup state, docs | In progress |
| 2. Design system and shell | Tokens, themes, AppShell, navigation, core components | Planned |
| 3. Authentication | Signup, login, logout, sessions, rate limiting | Planned |
| 4. Finance | Accounts, transactions, transfers, savings, CSV import | Planned |
| 5. Tasks | Card and list views, status rules, detail modal | Planned |
| 6. Wardrobe | Uploads, grid, filters, manual outfits, optional AI | Planned |
| 7. Dashboard and settings | Real-data dashboard, timezone and mode preferences | Planned |

Persistence layers are added per milestone, so the foundation can be reviewed before any data model is written.
