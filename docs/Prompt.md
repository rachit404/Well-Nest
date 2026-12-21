# PROJECT: WELLNEST — Personal Life Management Dashboard

Act as a senior software architect, product engineer, UI/UX designer, frontend engineer, backend engineer and QA engineer.

Build a production-quality personal management application in the connected GitHub repository.

Your objective is to build a polished, maintainable, modular application that I can use every day to manage my personal finances, wardrobe and one-time responsibilities.

Do not treat this as a generic dashboard-generation task.

Think carefully about the user experience, data architecture, component design, business logic and maintainability before implementing anything.

## NON-NEGOTIABLE DEVELOPMENT RULES

1. Do not commit or push code without my explicit permission.
2. Do not overwrite existing repository work without inspecting it.
3. Do not generate generic AI-looking dashboard designs.
4. Do not put the entire application inside a few large components.
5. Build reusable custom UI components.
6. Minimize manual data entry.
7. Keep all important information editable.
8. Do not implement V2 shopping functionality.
9. Test and fix issues iteratively.
10. Ask me only when an essential product or technical decision cannot be safely inferred.

---

# PART 1 — TECHNOLOGY STACK

Use the following stack:

- Next.js App Router.
- React.
- TypeScript with strict mode.
- Tailwind CSS.
- MongoDB Atlas.
- Mongoose.
- Zod.
- React Hook Form.
- Recharts.
- dnd-kit.

Use modern, stable, mutually compatible versions.

Do not introduce unnecessary libraries.

### Architecture principles

- Server Components by default.
- Client Components only where interaction requires them.
- Server-side database access.
- Server-side validation and authorization.
- Clear separation between UI, business logic and data access.
- Feature-based modular architecture.
- Reusable components.
- No direct database access from client components.

Do not make the application dependent on a single giant page or component.

---

# PART 2 — ENVIRONMENT CONFIGURATION AND MONGODB READINESS

This section is especially important.

I want to connect MongoDB Atlas easily, even if the actual database credentials are added later.

Prepare the entire environment configuration from the beginning.

## Required environment files

Create:

- `.env.example`
- `.env.local.example` if useful for setup documentation.
- `.gitignore` entries for all real environment files.

Never commit `.env.local`, `.env`, or actual secrets.

## Environment variables

At minimum, define the following:

```env
# Application
NODE_ENV=development
NEXT_PUBLIC_APP_NAME=Daymark
APP_URL=http://localhost:3000

# MongoDB
MONGODB_URI=
MONGODB_DB_NAME=daymark

# Authentication
AUTH_SECRET=
SESSION_MAX_AGE_DAYS=7

# File Storage
STORAGE_DRIVER=local
LOCAL_STORAGE_PATH=./storage/uploads

# Optional future AI integrations
AI_PROVIDER=
AI_API_KEY=
AI_MODEL=
```

Do not expose private variables using the `NEXT_PUBLIC_` prefix.

The only public variables should be those genuinely needed by the frontend.

## Environment validation

Create a centralized environment configuration module.

Requirements:

- Validate server environment variables using Zod.
- Fail clearly when a required production variable is missing.
- Never print secrets in error messages.
- Never silently substitute insecure default credentials.
- Separate required variables from optional integrations.
- Provide clear setup instructions.

Create a reusable configuration module such as:

`src/lib/config/env.ts`

Do not access `process.env` randomly throughout the application.

## MongoDB connection

Create:

`src/lib/database/mongodb.ts`

Requirements:

- Reusable MongoDB connection.
- Connection caching for Next.js development hot reload.
- Avoid opening a new connection on every request.
- Handle connection failures gracefully.
- Expose a clear database connection status.
- Handle serverless deployment considerations.
- Keep database logic server-side.

If `MONGODB_URI` is not configured:

- Application UI should still be accessible in a clearly identified setup/development state.
- Display a helpful database-not-configured message.
- Do not pretend that records are being saved.
- Do not use browser localStorage as a hidden substitute for database persistence.
- Do not use fake financial data.
- Disable persistence-dependent operations with an understandable explanation.
- Allow UI development and component testing to continue.

When MongoDB is configured, all normal application operations must use the actual database.

## MongoDB documentation

Create:

`docs/MONGODB_SETUP.md`

Explain:

1. How to create a MongoDB Atlas account.
2. How to create a free cluster where available.
3. How to configure database access credentials.
4. How to configure network access.
5. How to obtain the connection string.
6. How to add the connection string to `.env.local`.
7. How to configure the database name.
8. How to verify the connection.
9. How to troubleshoot common connection errors.

Also document the distinction between development and production environment variables.

Create `.env.example` with placeholders only.

---

# PART 3 — UI/UX ENGINEERING (SEPARATE WORKSTREAM)

UI quality is a major priority.

Treat visual design as an independent engineering task, not something to improvise while implementing backend features.

Before building the individual modules, establish a consistent design system.

## 3.1 Design direction

The application should feel like a professionally designed productivity product.

Visual characteristics:

- Minimal.
- Elegant.
- Structured.
- Modern.
- Calm.
- Highly readable.
- Practical.
- Consistent.

Avoid the stereotypical AI-generated dashboard aesthetic.

Do not overuse:

- Gradients.
- Glassmorphism.
- Excessive shadows.
- Huge rounded cards.
- Colourful decorative containers.
- Random icons.
- Repetitive layouts.
- Oversized typography.
- Unnecessary animations.

Use whitespace intentionally.

Prioritize typography, alignment, hierarchy and information density.

The application must not look like a generic SaaS admin template.

## 3.2 Custom reusable component library

Build a reusable component library specifically for Daymark.

Do not blindly depend on prebuilt shadcn dashboard templates.

You may use Radix primitives or shadcn/ui primitives where appropriate, but the final visual design must be custom.

Create reusable components such as:

**Application components**
- AppShell
- Sidebar
- Topbar
- PageHeader
- NavigationItem
- ModeSwitcher
- ThemeSwitcher
- Breadcrumbs

**Data components**
- DataTable
- EmptyState
- SearchInput
- FilterBar
- SortMenu
- Pagination
- StatusBadge
- DateLabel
- CurrencyDisplay
- SummaryMetric

**Form components**
- FormField
- TextInput
- NumberInput
- DateInput
- SelectInput
- TextArea
- FormDialog

**Interaction components**
- Modal
- Drawer
- ConfirmationDialog
- DropdownMenu
- Tooltip
- Toast
- CommandMenu

**Layout components**
- SectionContainer
- ResponsiveGrid
- DetailPanel
- ContentCard
- SplitLayout

**Finance components**
- FinancialSummary
- TransactionTable
- AccountCard
- SavingsProgress
- MoneyDistributionChart

**Task components**
- TaskCard
- TaskListItem
- TaskStatusSelector
- TaskDetailModal
- DeadlineIndicator

**Wardrobe components**
- ClothingCard
- ClothingGrid
- OutfitCard
- ClothingUpload
- ClothingDetailModal

These are suggested components. Organize them sensibly and avoid creating components that have no meaningful reuse.

## 3.3 Component engineering rules

- Define consistent variants and sizes.
- Use TypeScript props and sensible defaults.
- Avoid duplicating component styles.
- Keep business logic out of generic UI components.
- Use accessible keyboard interactions.
- Support focus management in dialogs.
- Support responsive layouts.
- Provide loading, disabled, error and success states.
- Ensure consistent spacing and typography.
- Avoid passing excessive unrelated props through multiple component levels.

Use CSS variables and Tailwind theme configuration for design tokens.

Create a consistent token system for:

- Colours.
- Typography.
- Spacing.
- Borders.
- Shadows.
- Radii.
- Component heights.
- Focus states.

## 3.4 Visual review

After implementing each major module:

1. Inspect the actual rendered interface.
2. Review desktop layout.
3. Review mobile layout.
4. Identify inconsistent spacing.
5. Identify unnecessary visual clutter.
6. Check component consistency.
7. Refine the design.
8. Repeat until the UI is coherent.

Do not assume that successful compilation means the design is finished.

## 3.5 Application themes

Support light and dark themes.

Use a consistent theme across all modules.

---

# PART 4 — APPLICATION MODES

Implement two unrestricted application modes.

## Standard Mode

Default mode.

- Simple financial summaries.
- Essential information only.
- Minimal fields.
- Quick actions.
- Compact task display.
- Simple wardrobe browsing.

## Advanced Mode

- Detailed financial breakdowns.
- Account-level information.
- Additional filters.
- More data columns.
- Advanced analytics.
- Detailed transaction management.
- Additional wardrobe metadata.
- Advanced sorting and organization.

The mode switch must change the overall information density, available controls, navigation presentation and visual styling.

Both modes must use the same underlying data and business logic.

Persist the selected mode across sessions.

Do not duplicate pages or database records for different modes.

---

# PART 5 — AUTHENTICATION

Implement username/password authentication.

Pages:

- Signup.
- Login.
- Logout.
- Access denied.

Design simple, polished and responsive authentication screens.

Requirements:

- Username and password.
- Password visibility toggle.
- Form validation.
- Clear error messages.
- Loading states.
- Secure session handling.
- Password hashing using Argon2id or appropriately configured bcrypt.
- HTTP-only cookies.
- Secure cookie settings in production.
- SameSite protection.
- Session expiration and revocation.
- Login rate limiting.
- Server-side route protection.
- User-level data isolation.

Support multiple independent accounts.

A user must never access another user's records.

Do not require Google login or other social authentication.

---

# PART 6 — MAIN DASHBOARD

The dashboard should answer:

1. What needs my attention?
2. How is my money distributed?
3. What responsibilities are pending?

Display:

- Financial snapshot.
- Income and expense summary.
- Savings progress.
- Upcoming task deadlines.
- Overdue tasks.
- Recent activity.
- Quick actions.

Avoid unnecessary charts and metrics.

Every displayed value must come from real database records.

---

# PART 7 — FINANCE MODULE

Finance is a primary V1 feature.

## Standard View

Display:

- Total income.
- Total expenses.
- Net savings.
- Savings goals.
- Account-wise money distribution.
- Recent transactions.

Default currency: INR.

## Transaction types

Support:

- Income.
- Expense.
- Transfer.

Transaction fields:

- Amount.
- Date.
- Category.
- Account.
- Destination account for transfers.
- Payment method.
- Optional description.

Automatically populate creation timestamps.

Keep manual transaction creation simple.

Support editing and deletion.

Transfers must not count as income or expenses.

## Accounts

Allow creating:

- Bank accounts.
- Slice.
- Cash.
- Other financial platforms.
- Other payment accounts.

Track balances and money distribution.

Allow transfers between accounts.

## Savings

Support savings goals with:

- Goal name.
- Target amount.
- Current allocation.
- Optional target date.

Support editable allocations.

## Advanced Finance View

Include:

- Detailed transaction table.
- Account balances.
- Category-wise expenses.
- Monthly comparisons.
- Income and expense trends.
- Savings allocations.
- Transfers.
- Filters and sorting.
- Import history.
- Reconciliation support.

Use drag-and-drop only where genuinely useful, such as arranging savings goals or dashboard widgets.

## Bank statement imports without AI

Support:

- CSV.
- XLSX.
- Text-based PDF statements.

Use deterministic parsing libraries.

For PDF:
- Extract embedded text.
- Parse transaction rows.
- Identify date, description, debit, credit and balance.
- Support bank-specific parser adapters.
- Start with a generic parser.
- Provide editable field mapping.
- Display a preview before import.
- Detect duplicates.
- Allow manual correction.

For scanned PDFs:
- Provide an optional OCR pathway.
- Clearly identify that OCR is required.
- Do not claim that ordinary PDF text extraction supports scanned documents.

Never import uncertain transactions automatically.

## Financial correctness

- Store amounts as integer paise.
- Never use floating-point arithmetic for money.
- Keep creation timestamps separate from transaction dates.
- Validate all financial operations.
- Use atomic database transactions where necessary.
- Recalculate summaries after edits and deletions.
- Maintain an appropriate audit trail.

---

# PART 8 — WARDROBE MODULE

Include this in V1.

Shopping discovery is V2 and must not be implemented now.

## Inventory

Allow uploading clothing photographs.

Categories:

- Shirts.
- T-shirts.
- Trousers.
- Jeans.
- Shoes.
- Jackets.
- Accessories.
- Other.

Metadata:

- Photo.
- Category.
- Colour.
- Brand.
- Size.
- Occasion.
- Season.

Keep metadata optional wherever possible.

Support:

- Adding.
- Editing.
- Deleting.
- Filtering.
- Sorting.
- Browsing.

Use attractive clothing cards and a clean grid.

## Outfit combinations

Support manual outfit creation by selecting multiple existing wardrobe items.

Also provide AI-assisted outfit recommendations.

Recommendations should consider:

- Colour coordination.
- Occasion.
- Season.
- Clothing type.
- Formality.
- Style compatibility.

Allow saving favourite outfits.

Do not invent clothing items.

## AI architecture

Keep AI integrations optional and replaceable.

Do not hardcode one provider throughout the application.

Do not upload photographs to external AI providers without explicit user consent.

Basic wardrobe functionality must work without AI.

## Image storage

Create a replaceable storage abstraction.

Support private persistent storage.

MongoDB should store metadata and references, not large image binaries.

Validate file type and size.

Prevent public access to private images.

---

# PART 9 — TASK MANAGEMENT

This is strictly a one-time task tracker.

Do not implement:

- Daily habits.
- Exercise tracking.
- Recurring routines.
- Streaks.

## Main interface

Provide:

- Card/block view.
- Compact list view.

Each task must display:

1. Task name.
2. Created at (small date and time).
3. One-line summary.
4. Status.
5. Deadline if available.

The task name is the main visual priority.

Keep task cards compact.

## Creation form

Required:

- Task name.

Optional:

- One-line summary.
- Deadline.
- Detailed description.

Automatic:

- Creation timestamp.
- Initial status: Not Started.

Do not require manual status selection at creation.

## Status definitions

1. Not Started — Created but work has not started.
2. In Progress — Work is underway.
3. On Hold — Temporarily paused.
4. Delayed — Deadline passed while incomplete.
5. Completed — Successfully finished.
6. Cancelled — No longer required.

## Automatic deadline handling

- Incomplete tasks become Delayed after their deadline passes.
- Completed tasks never become Delayed.
- Cancelled tasks never become Delayed.
- Manual status changes are allowed.
- Deadlines are editable.
- When an automatically delayed task gets a future deadline, restore its previous active status.
- Track automatic versus manual status transitions.

Calculate overdue state correctly whenever tasks are loaded.

Do not depend exclusively on a scheduled background job.

Use the user's configured timezone for deadline calculations.

## Overdue visual treatment

Use restrained visual attention:

- Soft red shadow.
- Thin red border.
- Muted red deadline text.
- Small overdue label.

No flashing animations or aggressive warning banners.

## Task detail modal

Clicking a task opens an editable modal or side panel.

Include:

- Title.
- Summary.
- Description.
- Created timestamp.
- Deadline.
- Status.
- Last updated.
- Notes.

Allow editing, completing, cancelling and deleting.

Save changes reliably and show clear feedback.

---

# PART 10 — V2 BOUNDARY

Do not implement these now:

- Shopping website search.
- Online product comparison.
- Product discovery.
- Price tracking.
- Shopping wishlists.
- Automated shopping recommendations.

Keep the architecture extensible for future shopping integration.

Do not spend V1 development time implementing V2 functionality.

---

# PART 11 — MODULAR FOLDER STRUCTURE

Organize the application by feature.

Suggested structure:

```text
src/
  app/
    (auth)/
      login/
      signup/
    (dashboard)/
      dashboard/
      finance/
      wardrobe/
      tasks/
      settings/
    api/

  components/
    ui/
    layout/
    shared/

  features/
    auth/
      components/
      services/
      repositories/
      schemas/
      types/

    finance/
      components/
      services/
      repositories/
      schemas/
      types/
      utils/
      parsers/

    wardrobe/
      components/
      services/
      repositories/
      schemas/
      types/

    tasks/
      components/
      services/
      repositories/
      schemas/
      types/

  lib/
    config/
    database/
    auth/
    storage/
    security/
    validation/

  models/
  hooks/
  types/
```

Additional root directories:

```text
docs/
tests/
scripts/
storage/
```

Adjust the structure if there is a compelling architectural reason.

Keep components small and focused.

Separate:

- Presentation.
- Business logic.
- Data access.
- Validation.
- Authentication.
- Storage.
- API handlers.

Use strict TypeScript.

Avoid `any` unless justified.

---

# PART 12 — DATABASE MODELS

Create suitable Mongoose models.

At minimum:

- User.
- Session.
- Account.
- Transaction.
- SavingsGoal.
- Task.
- WardrobeItem.
- Outfit.
- ImportJob.
- ActivityLog.

Every user-owned document must have an owner reference.

Implement appropriate indexes.

Validate documents.

Enforce user isolation at the repository/service level.

Document important relationships and financial invariants.

Avoid storing redundant calculated values without a clear consistency strategy.

---

# PART 13 — DOCUMENTATION

Create and maintain:

- README.md
- ARCHITECTURE.md
- DATABASE.md
- DEVELOPMENT.md
- SECURITY.md
- FEATURE_OVERVIEW.md
- MONGODB_SETUP.md
- ENVIRONMENT_SETUP.md

Document:

- Project setup.
- Environment variables.
- MongoDB configuration.
- Database models.
- Feature architecture.
- Local development.
- Testing.
- Deployment.
- Security considerations.

Keep documentation aligned with the actual implementation.

---

# PART 14 — TESTING

Test:

## Authentication
- Signup.
- Login.
- Logout.
- Session expiration.
- Authorization.
- User isolation.

## Finance
- Income.
- Expenses.
- Transfers.
- Account balances.
- Savings allocations.
- Financial calculations.
- Statement parsing.
- Duplicate detection.
- Editing and deletion.

## Tasks
- Creation.
- Editing.
- Status transitions.
- Deadline changes.
- Automatic overdue handling.
- Completed and cancelled task protection.

## Wardrobe
- CRUD operations.
- Image upload.
- File validation.
- Outfit creation.

## General quality
- TypeScript.
- Lint.
- Production build.
- API validation.
- Responsive UI.
- Error handling.
- Empty states.
- Loading states.

Use realistic test fixtures.

Do not weaken tests to hide bugs.

Repeat the test-and-fix cycle until critical and high-priority issues are resolved.

---

# PART 15 — DEVELOPMENT WORKFLOW

Follow these phases.

## Phase 1: Repository discovery

- Inspect the connected GitHub repository.
- Understand existing code.
- Check dependencies.
- Check existing conventions.
- Identify constraints.

Do not overwrite existing work blindly.

## Phase 2: Planning

Before implementation, prepare:

- Architecture plan.
- Folder structure.
- Database schema.
- UI design system.
- Reusable component inventory.
- Feature implementation plan.
- Environment setup plan.

Present the plan for review.

Ask questions only if genuinely essential.

## Phase 3: UI foundation

Build and validate:

- Design tokens.
- Typography.
- Theme system.
- Application shell.
- Navigation.
- Reusable components.
- Authentication screens.
- Standard/Advanced mode switch.

Establish visual consistency before building the individual modules.

## Phase 4: Feature implementation

Implement:

1. Authentication.
2. Dashboard.
3. Finance.
4. Wardrobe.
5. Tasks.
6. Settings and configuration.

Keep the application functional throughout.

## Phase 5: Validation

Run:

- Type checks.
- Lint.
- Unit tests.
- Integration tests.
- Production build.
- Important workflow checks.
- Visual review.

Identify issues, fix them and repeat relevant tests.

Do not declare completion while critical or high-priority issues remain unresolved.

## Phase 6: Final review

Present:

- Implemented features.
- Folder structure.
- Architecture summary.
- Database configuration.
- Environment variables.
- Test results.
- Known limitations.
- Setup instructions.
- Deployment instructions.

Wait for my review.

---

# PART 16 — STRICT GIT APPROVAL POLICY

This is non-negotiable.

You are allowed to:

- Create files.
- Edit files.
- Refactor.
- Install dependencies.
- Run tests.
- Fix bugs.
- Review diffs.

You are NOT allowed to:

- Commit changes automatically.
- Push to GitHub automatically.
- Merge branches automatically.

Before committing:

1. Show the changes.
2. Summarize the completed work.
3. Confirm relevant tests pass.
4. Explain unresolved issues.
5. Wait for my explicit approval.

Only when I explicitly say:

**APPROVE AND COMMIT**

may you create a commit.

Do not interpret approval of a design or feature as commit permission.

---

# FINAL INSTRUCTIONS

Build a product that prioritizes:

1. Ease of use.
2. Visual quality.
3. Privacy and security.
4. Correctness.
5. Modularity.
6. Maintainability.
7. Minimal manual effort.

I prefer a smaller, well-engineered application over a large application full of superficial features.

Start by inspecting the repository and presenting your architecture, UI system and implementation plan.

Do not begin destructive changes without understanding the repository.

Do not commit without my explicit permission.