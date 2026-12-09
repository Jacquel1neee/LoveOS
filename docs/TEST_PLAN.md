# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 16 tests, along with 3 shell Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 in progress

With the local Supabase stack running, `npm run test:db` runs 119 pgTAP assertions across five files. The 58 settings/modes/pause assertions cover verified-account checks, shared/private settings, date/theme validation, couple isolation, mutual mode approval, Adult Mode denial, capability authorization, pause-reason privacy, pause/resume, activity history, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, exercises Auth and PostgREST for two couples, and races confirmations for one recipient. Fixtures are deleted afterward. Chromium tests exercise local registration, email confirmation, profile persistence, password reset and a four-context journey for invitations, settings, modes, pause/resume, isolation and unbinding. The four-user journey uses administrator credentials only to create and delete its isolated fixture users. These tests do not establish production readiness; broader concurrency, hosted configuration, OAuth, account deletion and realtime revocation remain unverified.

## Later phases

Add targeted unit tests for business rules; integration tests for auth, mutual couple binding, tasks, wallet, rewards, repair, and consent; and Playwright flows using two independent browser contexts. Include cross-couple access-denial and PWA/offline tests. Physical iPhone behavior must be reported separately from browser emulation.
