# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 16 tests, along with 3 shell Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 completed (local acceptance)

With the local Supabase stack running, `npm run test:db` runs 175 pgTAP assertions across six files. The 58 settings/modes/pause assertions cover verified-account checks, shared/private settings, date/theme validation, couple isolation, mutual mode approval, Adult Mode denial, capability authorization, pause-reason privacy, pause/resume, activity history, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, exercises Auth and PostgREST for two couples, and races confirmations for one recipient. Fixtures are deleted afterward. Chromium tests exercise local registration, email confirmation, profile persistence, password reset and a four-context journey for invitations, settings, modes, pause/resume, isolation and unbinding. The four-user journey uses administrator credentials only to create and delete its isolated fixture users.

## Phase 3A missions

The mission database suite adds 56 pgTAP assertions for verified access, mode gating, draft visibility, direct-write denial, task transitions, checklist completion, weighted rating, revision/resubmission, dispute handling, extensions, game-pause behavior, cross-couple reads/writes, unbinding access revocation, and denial of expiration without Mission mode. The four-user browser journey covers role-limited creation, draft publication, accept/start, checklist and text submission, revision, weighted review, completion after refresh, history, cross-couple read denial, and former-member read denial. The same browser test cleans up its synthetic users and mission row. These tests are local acceptance evidence, not production readiness.

Production gates still include hosted configuration and privileges, provider OAuth/email, full account deletion/retention, distributed abuse protection, exhaustive concurrency, realtime revocation, and physical-device review.

## Later phases

Add targeted unit tests for business rules; integration tests for auth, mutual couple binding, tasks, wallet, rewards, repair, and consent; and Playwright flows using two independent browser contexts. Include cross-couple access-denial and PWA/offline tests. Physical iPhone behavior must be reported separately from browser emulation.
