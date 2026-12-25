# Security

How WellNest protects user data and secrets. This describes controls that exist in the code;
where a control has a known limit, the limit is stated explicitly.

## Guiding rules

- Server configuration and all data access are server-only. Modules that must never reach the
  browser import `server-only`.
- Authentication and authorization are enforced on the server; UI checks are never trusted.
- The single source of `process.env` is `src/lib/config/env.ts`. Its error messages name the
  failing variables, never their values.

## Authentication

- **Passwords** are hashed with bcrypt at cost factor 12 (`src/lib/security/passwords.ts`).
  Passwords are validated to 8+ characters and at most 72 bytes (bcrypt's input limit).
- **Sessions** (`src/lib/auth/session.ts`):
  - A 32-byte random token (`base64url`) is issued; only its `HMAC-SHA256` digest, keyed by
    `AUTH_SECRET`, is stored (`WellNestSession._id`). The raw token lives only in the cookie.
  - Cookie flags: `httpOnly`, `secure`, `path=/`, `expires`; `sameSite` is `lax` in production
    and `none` in development so the cross-site preview frame can send it.
  - Lifetime comes from `SESSION_MAX_AGE_MINUTES` (default 5 minutes). Expired sessions are
    purged on the next sign-in; lookups require `expiresAt > now`.
- **`AUTH_SECRET`** keys the session hash. It is required in production (min 32 chars); in
  development a random per-process secret is generated so no known default is ever used.
- **Sign-in** uses a decoy bcrypt hash for unknown usernames so response time does not reveal
  whether a username exists (`auth.service.ts`).

## Authorization

- `requireUser()` resolves the session cookie to a user (or redirects to login) and is the
  entry point for every protected page, action, and route handler.
- Every repository method that touches user data takes a `userId` and filters on it, so a
  logged-in user cannot read or modify another user's rows.
- Wardrobe photo reads go through `isOwnedPhoto(userId, key)`; a key that is not owned by the
  caller returns `404` (`/api/wardrobe/photos/[key]`).

## Rate limiting

- Sign-in is limited to 5 attempts per 15 minutes per username using a fixed-window counter
  (`src/lib/security/rate-limit.ts`).
- **Limit:** the counter is in-memory, so it resets when the process restarts and is not shared
  across instances. It slows credential stuffing, it does not stop it — use an external store
  if the app is scaled horizontally.

## Input validation

- All external input (forms, action payloads, route params) is parsed with zod schemas in each
  feature's `schemas/` folder before use.
- Validation failures throw `DomainError` with a safe, user-facing message; unexpected errors
  are logged by name only and replaced with a generic message (`run-action.ts`), so stack
  traces and driver internals never reach the client.

## File uploads

Wardrobe photos (`src/lib/storage/photo-storage.ts`):

- Max 5 MB; real type detected from leading bytes (JPEG / PNG / WebP), never the client MIME.
- Storage keys are server-generated (`<uuid>.<ext>`) and validated against a strict pattern
  before any path is built, so a key cannot escape the storage root.
- Files are served with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-cache`.

PassBook statements (`/api/pb/import`):

- Max 15 MB; must start with the `%PDF-` magic bytes; statements capped at 250 pages.
- Parsing runs in the Node.js runtime with `pdfjs-dist`; scanned pages are sent only to the
  local OCR service.

## Local OCR service

- `OCR_SERVICE_URL` is validated to be an HTTP loopback URL (`localhost`, `127.0.0.1`, `[::1]`)
  with no path, credentials, query, or fragment, so statement images are never sent off-host.
- In development it defaults to `http://127.0.0.1:8000`; in production it must be set explicitly.

## HTTP headers and network policy (`next.config.ts`)

- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
  (`no-referrer` on `/login`), `X-Frame-Options: SAMEORIGIN`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- `Strict-Transport-Security` is added in production.
- `poweredByHeader` is disabled; server-action `allowedOrigins` and `allowedDevOrigins` are
  restricted to `127.0.0.1` outside production.

## Known limitations

- Rate limiting is per-process, in-memory (see above).
- Sessions are not bound to a device or IP.
- Development cookies use `sameSite: 'none'` so the preview frame works; production uses `lax`.
