# Feature overview

WellNest is a personal life-management app: money, tasks, wardrobe, and imported bank
statements in one place. It is a Next.js (App Router) app that renders server components by
default and keeps all data access on the server. See
[docs/ARCHITECTURE.md](./ARCHITECTURE.md) for the layer rules, [docs/DATABASE.md](./DATABASE.md)
for models, and [docs/SECURITY.md](./SECURITY.md) for the security controls.

## Modules

### Authentication
Signup, login, logout, and server-side sessions. Passwords are bcrypt-hashed; sessions are
HMAC-digested tokens in an httpOnly cookie. A demo account is seeded on demand. See
`src/features/auth` and `src/lib/auth`.
Routes: `/login`, `/signup`, `/access-denied`.

### Dashboard (`/`)
A real-data overview: open/delayed task counts, account and wardrobe totals, a monthly
financial snapshot, a cash-flow chart, overdue/upcoming tasks, recent transactions, savings-goal
progress, a cross-module activity feed, and quick actions. Built in
`src/app/(app)/page.tsx` from finance, task, and wardrobe services.

### Finance (`/finances`)
Accounts, transactions (income/expense/transfer), savings goals with contributions, CSV
import with reconciliation, and monthly summaries. See `src/features/finance`.

### Tasks (`/tasks`)
One-time tasks with deadlines, card and list views, status rules (open / in-progress / delayed
/ completed / cancelled) with system-derived status plus a manual override, filters, search,
and bulk actions. See `src/features/tasks`.

### Wardrobe (`/wardrobe`)
Clothing items with photo uploads, category/season/occasion filters, favourite outfits, and
outfit suggestions. Photos are stored on local disk and served only to their owner. See
`src/features/wardrobe` and `src/lib/storage/photo-storage.ts`.

### PassBook (`/pb`)
Multi-account bank statements: create accounts, import statement PDFs, review and edit parsed
entries, flag overlapping/duplicate rows, soft-delete an account for 14 days, and export to
Excel. Native PDF text is parsed first; scanned pages fall back to the local OCR service. The
UI is split into `PbWorkspace` (orchestration), `PbSummaryCards`, `PbUploadZone`,
`PbEntryTable`, and `PbExportControls`. See `src/features/pb`.

### Settings (`/settings`)
Account updates (username, password), timezone, display theme, app mode, and setup status
(database / auth secret / storage). See `src/app/(app)/settings`.

## Display preferences

- **Themes (6):** `light`, `dark`, `midnight`, `aurora`, `ledger-light`, `ledger-dark`.
- **Modes (2):** `standard` and `advanced` (advanced reveals extra detail such as goal target
  dates and the cash-flow chart).
- **Task view:** `cards` or `list`.

Preferences are stored in cookies; see `src/lib/config/preferences.ts`.

## HTTP endpoints

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/export` | GET | Full JSON export (`formatVersion: 2`) of the user's finance, task, wardrobe, and PassBook data |
| `/api/pb/import` | POST | Import a bank-statement PDF (multipart), parse + optional OCR, insert entries |
| `/api/pb/export` | GET | Excel (`.xlsx`) export of PassBook entries, optionally filtered by account/date |
| `/api/wardrobe/photos/[key]` | GET | Serve an owned clothing photo |

All endpoints require a logged-in user and scope data to that user.

## External dependency

Scanned statement PDFs are sent only to a **local OCR service** (`OCR_SERVICE_URL`, a loopback
HTTP URL). Native-text PDFs are parsed in-process with `pdfjs-dist`. See
[docs/SECURITY.md](./SECURITY.md) and [docs/ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md).
