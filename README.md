# WellNest

A personal dashboard for managing finances, a wardrobe and one-time tasks. Standard and Advanced modes share one data layer.
Settings provide four persistent color palettes; the Standard dashboard and Advanced finances include a six-month income and spending chart.

## Status

The dashboard, authentication, finance, PassBook, task, wardrobe, and settings interfaces are implemented. Authentication and PassBook bank-statement data use MongoDB when configured; finance, tasks, and wardrobe still use clearly labeled in-memory sample records that reset when the development server restarts. V2 enhancements are tracked in `docs/V2.md`, and the active V3 roadmap is in `docs/plan-v3.md`.

## Quick start

```bash
npm install
cp .env.example .env.development.local
npm run dev
```

Open http://localhost:3000. Without `MONGODB_URI`, the local preview uses sample in-memory data and a server-seeded placeholder account. Create a local account from the sign-up page if needed. This mode is for local review only.

- Environment variables: `docs/ENVIRONMENT_SETUP.md`
- MongoDB Atlas: `docs/MONGODB_SETUP.md`
- Local development and checks: `docs/DEVELOPMENT.md`

## Documentation

| Document | Contents |
| --- | --- |
| `docs/ARCHITECTURE.md` | Layers, folder structure, milestones |
| `docs/DEVELOPMENT.md` | Local workflow, scripts, checks |
| `docs/ENVIRONMENT_SETUP.md` | Every environment variable and its behaviour |
| `docs/MONGODB_SETUP.md` | Atlas setup and troubleshooting |
| `docs/V2.md` | Approved V2 enhancements and the V4 shopping boundary |
| `docs/plan-v3.md` | Active V3 context, gaps, enhancements, and batched execution plan |
