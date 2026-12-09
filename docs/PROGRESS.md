# Development progress

## Current milestone

Phase 1 complete; Phase 2 is next.

### Completed

- Inspected the empty macOS workspace; Node.js, npm, Git, and SQLite are available. No Supabase CLI or Wrangler was present.
- Created the Vite + React + TypeScript project and initialized a local Git repository. No existing history or user files were overwritten.
- Added responsive desktop sidebar and mobile five-tab navigation with route-backed screens.
- Added the initial Strawberry-inspired light/dark theme, system theme support, and shell translations for Simplified Chinese, English, Traditional Chinese, and Malay.
- Added Vite PWA manifest, 192/512 PNG icons, Apple touch icon, generated service worker, and an offline public route shell. Private API caching is not configured.
- Preserved the full pasted product specification at `docs/PRODUCT_SPEC.md`.

### Not implemented

- No registration, authentication, user profile persistence, couple binding, database, or private-data flow exists.
- Mission, connect, and repair routes are informative phase-gated screens, not working product workflows.
- Theme and language choices are in-memory and reset on reload.
- No cloud provider, paid resource, external repository, or deployment is configured.
- Physical iPhone installation behavior has not been tested.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 7 tests.
- `npm run test:security` — passed, 4 checks.
- `npm run build` — passed; generated the service worker and install manifest.
- `npm run test:e2e` — passed, 3 Chromium tests including offline public-route navigation.
- `npm audit --omit=dev` — 0 production vulnerabilities.
- Full `npm audit` — 4 moderate advisories in the Vite PWA/Workbox build chain; the forced downgrade suggested by npm is incompatible with Vite 8, so it was not applied.

The local production preview was served by Playwright at `http://127.0.0.1:4173` during E2E verification. The local development app is running at `http://127.0.0.1:5173/`. No physical iPhone test or external deployment was performed.

### Next

Begin Phase 2 with Supabase Auth, migration design, mutually accepted expiring invitations, and row-level data isolation. No credentials are required until the user chooses to configure an external Supabase project.
