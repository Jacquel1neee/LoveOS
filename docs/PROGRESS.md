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
- Added local-development-only email registration, verification, login, password recovery, logout, and display-name editing with four-language UI. Data is stored in local Supabase, not browser storage.
- Added verified-email checks to profile and couple RLS/RPC entry points, and tested competing confirmations for one recipient.
- `npm run dev:full` starts the local services and frontend without writing keys to a file. The local stack retains its data when stopped.
- Added local-only invitation creation, code/link/QR sharing, preview, acceptance, creator confirmation, cancellation and recipient rejection; a basic home/partner view and independent unbinding use local Supabase. Status is polled, not realtime.
- Four independent browser contexts formed two unrelated couples, checked partner identities and isolation, and tested independent unbinding. This does not cover shared settings or modes.

### Not implemented

- A complete couple dashboard, shared settings, relationship modes, and pause/resume are not implemented. Profile onboarding currently supports display name only. The backend and UI are local development foundations, not a released private-data flow.
- Google OAuth, Apple sign-in, account deletion, hosted Supabase configuration, native storage/callbacks, and full Phase 2 security validation remain unimplemented.
- Mission, connect, and repair routes are informative phase-gated screens, not working product workflows.
- Theme and language choices are in-memory and reset on reload.
- No cloud provider, paid resource, external repository, or deployment is configured.
- Physical iPhone installation behavior has not been tested.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 14 tests (including the 7 security-policy checks).
- `npm run test:security` — passed, 7 checks.
- `npm run test:db` — passed, 61 pgTAP checks using local Supabase.
- `npm run test:integration` — passed, one local Auth/PostgREST flow with four verified-email accounts and two couples, including a competing-confirmation race.
- `npm run build` — passed; generated the service worker and install manifest.
- `npm run test:e2e` — passed, 5 Chromium tests: 3 shell tests, one local authentication/profile/reset journey, and one four-user invitation/unbinding journey.
- `npm audit --omit=dev` — 0 production vulnerabilities.
- Full `npm audit` — 4 moderate advisories in the Vite PWA/Workbox build chain; the forced downgrade suggested by npm is incompatible with Vite 8, so it was not applied.

The local production preview was served by Playwright at `http://127.0.0.1:4173` during shell E2E verification. The local development app was verified at `http://127.0.0.1:5173/`, with local email capture at `http://127.0.0.1:54324/`. No physical iPhone test or external deployment was performed.

### Next

Continue Phase 2 at **Task D: shared couple settings**: define and test member-scoped storage, validated updates and required mutual approval, then complete Task E relationship modes and Task F mutual pause/resume. Expand the basic dashboard and four-user browser journey to cover those features, and complete profile onboarding, abuse, concurrency and revocation gates. Do not expose private shared content or deploy until these gates pass. Phase 3 is blocked.
