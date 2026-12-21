# Development

## Requirements

- Node.js 20.9 or newer (Next.js 16 requirement). Node 22 LTS is recommended.
- npm (the lockfile is `package-lock.json`).

## Setup

```bash
npm install
cp .env.example .env.development.local
```

Fill in `.env.development.local` as described in `docs/ENVIRONMENT_SETUP.md`. Leaving `MONGODB_URI` empty is valid for UI work.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server on http://localhost:3000 |
| `npm run build` | Production build. Run before every deployment. |
| `npm run start` | Serves the production build |
| `npm run lint` | ESLint with the Next.js rules |
| `npm run typecheck` | TypeScript in strict mode, no emit |
| `npm test` | Run focused unit tests with Vitest |

## Checks before committing

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Layout of the code

- `src/app`: routes, layouts and the global stylesheet. Keep pages thin.
- `src/features/<feature>`: feature code split into `components`, `services`, `repositories`, `schemas` and `types`.
- `src/components`: reusable UI with no business logic.
- `src/lib/config`: environment validation (`env.ts`) and public app settings (`app.ts`).
- `src/lib/database`: MongoDB connection and status.

Read `docs/ARCHITECTURE.md` for the rules that keep these layers separate.
