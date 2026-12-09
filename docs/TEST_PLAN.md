# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 13 tests (including 6 PWA security-policy assertions), along with 3 shell Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 in progress

With the local Supabase stack running, `npm run test:db` runs 39 pgTAP assertions covering verified-account checks, RLS, invitations, expiry, cancellation, throttling, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, exercises Auth and PostgREST for two couples, and races confirmations for one recipient. Fixtures are deleted afterward. A separate Chromium test exercises local registration, email confirmation, profile persistence, invalid login, password reset, and login with the new password. These tests do not establish production readiness; add broader concurrency, hosted configuration, OAuth, account deletion, realtime revocation, and the required four-user couple UI journey before enabling private UI.

## Later phases

Add targeted unit tests for business rules; integration tests for auth, mutual couple binding, tasks, wallet, rewards, repair, and consent; and Playwright flows using two independent browser contexts. Include cross-couple access-denial and PWA/offline tests. Physical iPhone behavior must be reported separately from browser emulation.
