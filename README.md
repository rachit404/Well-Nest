# WellNest

A personal dashboard for managing finances, a wardrobe and one-time tasks. Standard and Advanced modes share one data layer.
Settings provide four persistent color palettes; the Standard dashboard and Advanced finances include a six-month income and spending chart.

## Status

The dashboard, authentication, finance, task, wardrobe, and settings interfaces are implemented. Until MongoDB repositories are connected, development uses clearly labeled sample records held in memory; changes reset when the development server restarts. Do not configure `MONGODB_URI` expecting persistence yet. V2 enhancements and scope are tracked in `V2.md`.

## Quick start

```bash
npm install
cp .env.example .env.development.local
npm run dev
```

Open http://localhost:3000. Without `MONGODB_URI`, the local preview uses sample in-memory data and the sign-in page displays the demo credentials. This mode is for local review only.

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
| `V2.md` | Approved V2 enhancements and the V4 shopping boundary |
