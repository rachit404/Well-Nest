# WellNest — Plan V3 (Context, Enhancements & Batched Execution)

**Status:** Active  
**Created:** 2026-12-25  
**Git policy:** Do **not** commit, push, or merge automatically. Explicit user approval (`APPROVE AND COMMIT`) is required before any commit.

> [!NOTE]
> This plan consolidates `docs/Prompt.md`, `docs/V2.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, `docs/ENVIRONMENT_SETUP.md`, and `docs/MONGODB_SETUP.md` against the **actual repository state** as of commit `1df90b7`. It tracks what is done, what remains, UI/UX and functional enhancements, and executes in small verifiable batches turn by turn.

---

## 1. Core Motive & Non-Negotiable Principles

- Build a calm, minimal, practical, everyday personal dashboard covering **Finances**, **PassBook**, **One-Time Tasks**, **Wardrobe**, and **Settings**.
- Avoid stereotypical AI-generated dashboards (no gratuitous gradients, oversized cards, heavy shadows, clutter, or flashy animation).
- Keep manual effort low and keep all important records **editable** and **recoverable**.
- Maintain strict layering: `UI -> services -> repositories -> models`, with Server Components by default and server-only DB access/authorization scoped by `userId`.
- Keep financial arithmetic in **integer paise** (no floating-point money math in Finance). Transfers never count as income or expense.
- Support two modes (**Standard** vs **Advanced**) over one single source of truth — never duplicate pages or data.
- Keep private data private; never fake persisted records or use `localStorage` as a hidden DB substitute.
- Respect the **V4 Shopping Boundary**: do **not** implement shopping search, product comparison, price tracking, wishlists, purchase recommendations, or retailer/checkout integrations.
- Do **not** implement habits, streaks, or recurring routines in Tasks.

---

## 2. Current State — Already Done (Verified in Codebase)

| Area | Status | What is already implemented |
| --- | --- | --- |
| Foundation & Config | Done | Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, centralized Zod env validation (`src/lib/config/env.ts`), MongoDB cached connection helper (`src/lib/database/mongodb.ts`), Vitest setup. |
| Design System & Themes | Done | Custom UI primitives (`Button`, `Dialog`, `Alert`, `Card`, `EmptyState`, `FormField`, `ProgressBar`, `StatusBadge`, `SummaryMetric`, `Toast`, `ConfirmationDialog`, `DeleteRecordButton`). **6 persistent themes** (`light`, `dark` / J.A.R.V.I.S., `midnight`, `aurora`, `ledger-light`, `ledger-dark`), `prefers-reduced-motion` support, sticky frosted `SiteHeader`. |
| Authentication | Done | Username/password signup/login/logout, access-denied page, password hashing, HMAC-signed HTTP-only cookie sessions, rate limiting, MongoDB repository (`user.repository.ts`) + `WellNestSession` model with dev in-memory fallback. |
| Dashboard (`/`) | Done | Greeting + zoned date, 4 overview metrics, module cards, monthly financial snapshot, 6-month `MonthlyCashFlowChart` (Standard mode), upcoming deadlines (top 5), recent transactions (top 5), savings goals (Advanced mode), bottom quick links. |
| Finances (`/finances`) | Partial | Accounts, transactions, transfers, savings goals, month/date/type/account/category/search/sort filters, month-over-month deltas, category totals, 6-month chart (Advanced), CSV import preview/dedupe/history, balance reconciliation. **Still in-memory only.** |
| PassBook (`/pb`) | Done (needs refactor) | Multi-account bank statement workspace, PDF text + local OCR fallback (`local-ocr.service.ts`), overlap detection, search/filter/sort/pagination, Excel/export route, 14-day TTL soft-delete & restore. Uses MongoDB when `MONGODB_URI` is set. |
| Tasks (`/tasks`) | Partial | One-time task CRUD, 6 statuses, automatic deadline → `delayed` and restore to previous active status, card & compact list views, search/status/deadline/sort filters, bulk complete component. **Still in-memory only.** |
| Wardrobe (`/wardrobe`) | Partial | Clothing CRUD, local disk photo storage with magic-byte validation (`photo-storage.ts`), auth-gated photo route, search/category/colour/occasion/season/sort filters, manual outfits & favourites. **Still in-memory only.** |
| Settings (`/settings`) | Done | Account username/password forms, sign out, 6-theme selector, Standard/Advanced mode switcher, timezone selector, JSON export (`/api/export`), `SetupStatusPanel`. |

---

## 3. Gaps, Bugs & Enhancements To Be Done

### Critical / Production Blockers
1. **Persistence gap (`src/lib/placeholder/store.ts`):** Finance, Tasks, Wardrobe, and `/api/export` still read/write in-memory storage and explicitly throw in `NODE_ENV === 'production'`.
2. **Test reliability:** `src/lib/auth/session.test.ts` times out at 5,000 ms on cold dynamic import of `./session` (which imports `mongoose`).
3. **Export gap (`src/app/api/export/route.ts`):** Reads placeholder store directly (bypasses services), omits PassBook accounts/entries, and crashes in production.

### Functional Enhancements
4. **Finance editability:** Accounts (`AccountsPanel`) and savings goals (`GoalsPanel`) have create/delete (and add-to-goal) but **no edit dialog** for name, type, opening balance, target amount, allocation, or target date.
5. **Goal contribution history:** Track allocation changes with timestamp & optional note so users can audit savings progress.
6. **Finance import UX:** Add per-row include/exclude checkboxes in import preview, clearer status pills, and deterministic **XLSX** statement import (reusing the already-installed `xlsx` package).
7. **Tasks bulk actions & persistence:** Move selection checkboxes onto task cards/list items, support **bulk delete with confirmation** alongside bulk complete, and persist the user's `cards` vs `list` view preference in a cookie.
8. **Wardrobe detail modal & owned-item outfit suggestions:** Replace `target="_blank"` photo links with an in-app detail/lightbox dialog, show item thumbnails inside `OutfitCard`, and add an optional **local, rule-based outfit suggestion** helper that strictly combines items the user already owns (zero external AI calls).
9. **PassBook layering & modularity:** Extract `pb.repository.ts` from `pb.service.ts` (521 lines) and split `PbWorkspace.tsx` (572 lines) into focused subcomponents.

### UI / UX Enhancements
10. **Mobile navigation (`SiteHeader` / `AppNav`):** Primary nav currently wraps into multiple rows on narrow screens. Replace with a clean mobile-first layout (compact bottom tab bar or toggle drawer) without horizontal scrolling.
11. **Dashboard clarity:** Split **Overdue** vs **Upcoming** deadlines, show compact savings-goal progress in Standard mode too, add a cross-module **Recent activity** section, and elevate quick actions (including **PassBook** and **Add outfit**).
12. **Standard Finances parity:** Show a compact **Accounts** distribution summary in Standard mode (per `Prompt.md` Part 7), keeping full management, category breakdowns, reconciliation, chart, and imports in Advanced mode.
13. **Overdue task visual treatment:** Apply the calm `Prompt.md` overdue styling — thin muted-red border, soft red shadow, muted-red deadline text, small `Overdue` label, plus a subtle `Due today` cue. No flashing/aggressive banners.
14. **Actionable empty states & accessibility:** Give filtered empty states quick "Clear filters" or primary creation actions; audit dialog focus, ARIA labels, contrast across all 6 palettes, and dynamic `theme-color`.

### Documentation Drift
15. Update `docs/ARCHITECTURE.md` (currently shows Milestones 3–7 as `Planned`) and `README.md` (links to `V2.md` instead of `docs/V2.md`).
16. Create missing reference docs called for in `Prompt.md`: `docs/DATABASE.md`, `docs/SECURITY.md`, and `docs/FEATURE_OVERVIEW.md`.

---

## 4. Batched Execution Plan (Turn by Turn)

### Batch 1 — Baseline Stability, Task Overdue Polish & Doc Sync
- [x] Fix `src/lib/auth/session.test.ts` timeout cleanly (moved fake timers after dynamic import and raised timeout to 15s for cold `mongoose` import).
- [x] Apply calm overdue styling (thin red border, soft red shadow, muted-red deadline text, `Overdue` badge) and `Due today` indicator to `TaskCard` and `TaskListItem`; confirm completed/cancelled tasks never appear overdue (also fixed `deadlineMatches` in `task.service.ts` to exclude cancelled tasks).
- [x] Persist Task view preference (`cards` vs `list`) via `wellnest-task-view` cookie + `setTaskViewAction` + `TaskViewSwitcher` so reload restores the user's choice.
- [x] Sync `README.md` (`docs/V2.md` and `docs/plan-v3.md` links) and `docs/ARCHITECTURE.md` milestone table to reflect actual codebase state.
- **Verify:** `npm test` (8 files, 29/29 passed), `npm run typecheck` (passed), `npm run lint` (passed).

### Batch 2 — Responsive Shell & Dashboard Enhancements
- [x] Refined `SiteHeader`, `AppNav` (`MobileTabBar` active icon pill), `AppShell` (mobile bottom spacing), and `ModeSwitcher` (`Std`/`Adv` compact labels) so narrow screens stay single-row on top with a fixed 5-tab bottom bar and zero horizontal scroll.
- [x] Upgraded Dashboard (`/`): split Overdue (with soft red shadow + `Overdue` badge) vs Upcoming (with `Due today` badge), surfaced Savings goals in Standard and Advanced modes, extracted `buildRecentActivity` helper (`src/features/dashboard/lib/recent-activity.ts`) with unit test, added icons/timestamps to the activity feed, eliminated duplicate `listItems`/`listTasks` calls, and promoted quick actions including PassBook and Add outfit (`/wardrobe#outfits`).
- [x] Removed unused duplicate `mobile-nav.tsx` after confirming `MobileTabBar` was already wired in `app-nav.tsx`.
- **Verify:** `npm test` (9 files, 30/30 passed), `npm run typecheck` (passed), `npm run lint` (passed).

### Batch 3 — Finance Editability, Mode Parity & Import Upgrades
- [x] Added **Edit Account** (`updateAccount`, `updateAccountAction`, `AccountDialog` edit mode) and **Edit Goal** (`updateGoal`, `updateGoalAction`, `GoalDialog` edit mode, rejecting targets below allocated savings).
- [x] Added optional `note` and `contributions[]` history on `GoalRecord`, recorded on every `addToGoal` and surfaced cleanly inside a collapsible `<details>` section in `GoalsPanel`.
- [x] Enabled compact **Accounts** distribution panel with proportion bars in Standard Finances (full Add/Edit/Delete controls stay in Advanced).
- [x] Upgraded `TransactionImport` with per-row include/exclude checkboxes, `StatusBadge` labels (`Ready`/`Duplicate`/`Invalid`), and deterministic `.xlsx` first-sheet import via `xlsxBufferToCsv` (`src/features/finance/lib/spreadsheet.ts`) + `previewTransactionFileAction`.
- [x] Added unit tests in `src/features/finance/services/finance.service.test.ts` covering account update + isolation, goal history + target validation, selective CSV import, and `.xlsx` conversion.
- **Verify:** `npm test` (10 files, 34/34 passed), `npm run typecheck` (passed), `npm run lint` (passed).

### Batch 4 — Tasks Bulk UX & Wardrobe Visual/Outfit Polish
- [x] Replaced detached `TaskBulkActions` with inline checkboxes via `TaskBulkWorkspace` supporting **Select all**, **Complete**, and **Delete** (with `ConfirmationDialog`) plus `deleteTasks` / `deleteSelectedTasksAction`.
- [x] Added actionable `EmptyState` buttons (`Add task`, `Reset filters`) on Tasks page.
- [x] Added in-app `ItemDetailDialog` (replacing `target="_blank"` photo links in `ItemCard`).
- [x] Added thumbnail strips on `OutfitCard` and local, rule-based `suggestOutfits` + `OutfitSuggester` (owned items only, zero external AI calls).
- [x] Added focused tests: `src/features/tasks/services/task.service.test.ts`, `src/features/wardrobe/lib/outfit-suggestions.test.ts`.
- **Verify:** `npm test` (12 files, 37/37 passed), `npm run typecheck` (passed), `npm run lint` (passed).

### Batch 5 — MongoDB Persistence Migration (Finance, Tasks, Wardrobe)
- [x] Added user-scoped Mongoose repositories (dev-only in-memory fallback when `MONGODB_URI` is absent):
  - `src/features/finance/repositories/finance.repository.ts` (`WellNestAccount`, `WellNestTransaction`, `WellNestGoal`, `WellNestTransactionImport`)
  - `src/features/tasks/repositories/task.repository.ts` (`WellNestTask`)
  - `src/features/wardrobe/repositories/wardrobe.repository.ts` (`WellNestClothingItem`, `WellNestOutfit`)
- [x] Converted finance, task, and wardrobe services, server actions, pages (`page.tsx`, `finances/page.tsx`, `tasks/page.tsx`, `wardrobe/page.tsx`), and `/api/wardrobe/photos/[key]` to async repository-backed calls strictly scoped by `userId`.
- [x] Refactored `/api/export` to read from services (no direct `getPlaceholderStore()` access) and include PassBook accounts/entries (`formatVersion: 2`).
- [x] Updated `SetupStatusPanel.tsx`, `store.ts` doc comment/prod guard message, and `docs/MONGODB_SETUP.md` to reflect full MongoDB coverage.
- [x] Updated async service tests and added per-user data-isolation tests across finance, tasks, and wardrobe.
- **Verify:** `npm test` (13 files, 38/38 passed), `npm run typecheck` (passed), `npm run lint` (passed).

### Batch 6 — PassBook Refactor, Final Docs & Release Verification
- [x] Extracted `src/features/pb/repositories/pb.repository.ts` (Mongoose models, TTL indexes, dev fallback) so `pb.service.ts` is orchestration-only; behavior unchanged.
- [x] Split `PbWorkspace.tsx` (572 lines) into focused subcomponents (`PbSummaryCards`, `PbUploadZone`, `PbEntryTable`, `PbExportControls`, `formatStatementAmount` helper), preserving `ToastViewport scope="pb"`, dialogs, ARIA labels, and empty-state behavior.
- [x] Added `docs/DATABASE.md`, `docs/SECURITY.md`, and `docs/FEATURE_OVERVIEW.md`.
- [x] Ran full check suite: `npm test` (13 files, 38/38 passed), `npm run typecheck` (passed), `npm run lint` (passed), `npm run build` (Next.js 16.5.1 Turbopack, 13 routes generated).
- [x] Present final summary of diffs, test results, known limitations, and wait for explicit approval before any commit.

---

## 5. Progress Log

| Batch | Status | Notes |
| --- | --- | --- |
| Batch 1 | Done | All checks green: 29/29 tests, typecheck, lint. No commit/push made. |
| Batch 2 | Done | Responsive shell + Dashboard upgraded; 30/30 tests, typecheck, lint passed. No commit/push made. |
| Batch 3 | Done | Finance editability, goal history, Standard accounts view, XLSX/selective import; 34/34 tests, typecheck, lint passed. No commit/push made. |
| Batch 4 | Done | Tasks inline bulk + delete, Wardrobe lightbox + thumbnails + local outfit suggester; 37/37 tests, typecheck, lint passed. Ponytail installed repo-locally. No commit/push made. |
| Batch 5 | Done | Finance/Tasks/Wardrobe MongoDB repositories + async services/actions/pages, `/api/export` v2 with PassBook, docs synced, per-user isolation tests; 38/38 tests, typecheck, lint passed. No commit/push made. |
| Batch 6 | Done | PassBook repository extraction + `PbWorkspace` split into focused components, `DATABASE.md`/`SECURITY.md`/`FEATURE_OVERVIEW.md` added; 38/38 tests, typecheck, lint, and `npm run build` all passed. No commit/push made. |

---

## 6. Explicitly Deferred / Out of Scope

- **V4 Shopping:** product discovery, site search, price comparisons, alerts, wishlists, automated purchase recommendations, retailer/checkout integrations.
- **Tasks exclusions:** daily habits, exercise tracking, recurring routines, streaks.
- **AI exclusions:** no external AI API calls or photo uploads without explicit user opt-in and provider configuration.
