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
  components/layout    application shell, navigation, page header
  features/<feature>/  components, services, repositories, schemas, types
  lib/config           env validation and public settings
  lib/database         MongoDB connection and status
  lib/auth, storage, security, validation   later milestones
docs/                  project documentation
```

## Milestones

| Milestone | Scope | Status |
| --- | --- | --- |
| 1. Foundation | Scaffold, env validation, MongoDB connection and setup state, docs | Done |
| 2. Design system and shell | Tokens, 6 themes, AppShell, navigation, core components | Done |
| 3. Authentication | Signup, login, logout, sessions, rate limiting, MongoDB repository | Done |
| 4. Finance | Accounts, transactions, transfers, savings, CSV import, reconciliation | In progress (in-memory; MongoDB migration in Batch 5) |
| 5. Tasks | Card and list views, status rules, filters, bulk complete | In progress (in-memory; MongoDB migration in Batch 5) |
| 6. Wardrobe | Uploads, grid, filters, manual outfits, favourites | In progress (in-memory; MongoDB migration in Batch 5) |
| 7. PassBook | Multi-account statements, PDF + local OCR, overlap detection, TTL delete | Done (repository extraction planned in Batch 6) |
| 8. Dashboard and settings | Real-data dashboard, 6 palettes, timezone, mode, JSON export | Done (UX & export upgrades tracked in `docs/plan-v3.md`) |

See `docs/plan-v3.md` for the active batched roadmap and remaining enhancements.
