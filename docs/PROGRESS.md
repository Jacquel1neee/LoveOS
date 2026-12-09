# Development progress

## Current milestone

Phase 1 complete; Phase 2 is in progress. V5 cross-platform requirements are being incorporated without native packaging or paid services.

### Completed

- Inspected the empty macOS workspace; Node.js, npm, Git, and SQLite are available. No Supabase CLI or Wrangler was present.
- Created the Vite + React + TypeScript project and initialized a local Git repository. No existing history or user files were overwritten.
- Added responsive desktop sidebar and mobile five-tab navigation with route-backed screens.
- Added the initial Strawberry-inspired light/dark theme, system theme support, and shell translations for Simplified Chinese, English, Traditional Chinese, and Malay.
- Added Vite PWA manifest, 192/512 PNG icons, Apple touch icon, generated service worker, and an offline public route shell. Private API caching is not configured.
- Preserved the full pasted product specification at `docs/PRODUCT_SPEC.md`.
- Verified the `f193192` checkpoint and added the V5 cross-platform and app-store requirements.
- Added a fail-closed presentation availability evaluator and conservative platform capability interface; no native functionality is enabled.
- Added local Supabase configuration, a Supabase client factory, and an initial migration for owner-only profiles, invitation acceptance/confirmation, couple isolation, and unbinding.
- Tested real local Supabase email-confirmed signups and two independent couples with isolated test accounts; the test removes its own users afterward.
- The temporary local Supabase test stack was stopped after validation; its local data volume was preserved.

### Not implemented

- Registration, login, profiles, invitations, relationship modes, and unbinding are not connected to the application UI. The local backend is a development foundation, not a released private-data flow.
- Google OAuth, Apple sign-in, account recovery/deletion UI, hosted Supabase configuration, native storage/callbacks, and full Phase 2 security validation remain unimplemented.
- Mission, connect, and repair routes are informative phase-gated screens, not working product workflows.
- Theme and language choices are in-memory and reset on reload.
- No cloud provider, paid resource, external repository, or deployment is configured.
- Physical iPhone installation behavior has not been tested.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 11 tests.
- `npm run test:security` — passed, 4 checks.
- `npm run test:db` — passed, 29 pgTAP checks using local Supabase.
- `npm run test:integration` — passed, a local Auth/PostgREST flow with four verified-email accounts and two couples.
- `npm run build` — passed; generated the service worker and install manifest.
- `npm run test:e2e` — passed, 3 Chromium tests including offline public-route navigation.
- `npm audit --omit=dev` — 0 production vulnerabilities.
- Full `npm audit` — 4 moderate advisories in the Vite PWA/Workbox build chain; the forced downgrade suggested by npm is incompatible with Vite 8, so it was not applied.

The local production preview was served by Playwright at `http://127.0.0.1:4173` during E2E verification. The local development app is running at `http://127.0.0.1:5173/`. No physical iPhone test or external deployment was performed.

### Next

Continue Phase 2: add and test accessible authenticated UI, profile editing, invitation and unbinding flows, relationship modes with mutual approval, Google OAuth and recovery/deletion, and more concurrency, abuse, and realtime-revocation security tests. Do not enable private features or deploy until these gates pass. Hosted Supabase and OAuth provider authorization will eventually require the user; none has been requested or provisioned yet.
