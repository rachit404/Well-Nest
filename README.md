# WellNest

A personal dashboard for managing finances, a wardrobe and one-time tasks. Standard and Advanced modes share one data layer.

## Status

Milestone 1 (foundation) is in progress: project scaffold, environment validation, MongoDB connection with a not-configured state, and this setup page. Design system, authentication and the feature modules come in later milestones. See `docs/ARCHITECTURE.md`.

## Quick start

```bash
npm install
cp .env.example .env.development.local
npm run dev
```

Open http://localhost:3000. Without `MONGODB_URI` the app runs in setup mode and saves nothing.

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
