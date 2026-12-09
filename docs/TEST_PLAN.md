# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 14 tests (including 7 PWA security-policy assertions), along with 3 shell Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 in progress

With the local Supabase stack running, `npm run test:db` runs 61 pgTAP assertions covering verified-account checks, RLS, invitation previews, expiry, rejection, cancellation, throttling, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, exercises Auth and PostgREST for two couples, and races confirmations for one recipient. Fixtures are deleted afterward. Chromium tests exercise local registration, email confirmation, profile persistence, password reset and a four-context journey for invitations, binding, isolation and unbinding. The four-user journey uses administrator credentials only to create and delete its isolated fixture users. These tests do not establish production readiness; add settings and mode approval acceptance, broader concurrency, hosted configuration, OAuth, account deletion and realtime revocation coverage.

## Later phases

Add targeted unit tests for business rules; integration tests for auth, mutual couple binding, tasks, wallet, rewards, repair, and consent; and Playwright flows using two independent browser contexts. Include cross-couple access-denial and PWA/offline tests. Physical iPhone behavior must be reported separately from browser emulation.
