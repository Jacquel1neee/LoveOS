# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 11 tests (including 4 PWA security-policy assertions), along with 3 Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 in progress

With the local Supabase stack running, `npm run test:db` runs 29 pgTAP assertions covering RLS, two couples, invitations, expiry, cancellation, rejection, throttling, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, and exercises Auth and PostgREST for two couples. Fixtures are deleted afterward. These tests do not establish production readiness; add concurrency, hosted configuration, OAuth, account deletion, and realtime-revocation coverage before enabling private UI.

## Later phases

Add targeted unit tests for business rules; integration tests for auth, mutual couple binding, tasks, wallet, rewards, repair, and consent; and Playwright flows using two independent browser contexts. Include cross-couple access-denial and PWA/offline tests. Physical iPhone behavior must be reported separately from browser emulation.
