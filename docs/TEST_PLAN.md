# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 17 tests, along with 3 PWA shell Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 completed (local acceptance)

With the local Supabase stack running, `npm run test:db` runs 238 pgTAP assertions across seven files (175 Phase 2/3A assertions plus 63 wallet assertions). The 58 settings/modes/pause assertions cover verified-account checks, shared/private settings, date/theme validation, couple isolation, mutual mode approval, Adult Mode denial, capability authorization, pause-reason privacy, pause/resume, activity history, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, exercises Auth and PostgREST for two couples, races a wallet overspend, and races confirmations for one recipient. Fixtures are deleted afterward. Chromium tests exercise local registration, email confirmation, profile persistence, password reset and a four-context journey for invitations, settings, modes, pause/resume, wallet rewards/transfers, isolation and unbinding. The four-user journey uses administrator credentials only to create and delete its isolated fixture users.

## Phase 3A missions

The mission database suite adds 56 pgTAP assertions for verified access, mode gating, draft visibility, direct-write denial, task transitions, checklist completion, weighted rating, revision/resubmission, dispute handling, extensions, game-pause behavior, cross-couple reads/writes, unbinding access revocation, and denial of expiration without Mission mode. The four-user browser journey covers role-limited creation, draft publication, accept/start, checklist and text submission, revision, weighted review, completion after refresh, history, cross-couple read denial, and former-member read denial. The same browser test cleans up its synthetic users and mission row. These tests are local acceptance evidence, not production readiness.

## Phase 3B wallets

The wallet database suite adds 63 pgTAP assertions for zero wallet creation, amount and balance caps, verified-member/mode/pause checks, signed ledger entries, idempotency, direct-write denial, atomic mission reward and bonus settlement, reconciliation, cross-couple isolation, unbinding, and former-member denial. A separate transactional migration check verifies existing couples receive three zero wallets and that completed historical tasks create no ledger/reward settlement rows. The integration test completes an actual mission to fund a personal wallet, then races two simultaneous contributions whose combined amount exceeds that balance; exactly one succeeds, the other reports insufficient funds, and resulting wallet balances/ledger entries are checked. The four-user browser flow verifies reward and transfer persistence after refresh, receipt and shared-wallet history, insufficient-balance rejection without debit, cross-couple denial, and former-member denial. These tests run only against local Supabase.

Production gates still include hosted configuration and privileges, provider OAuth/email, full account deletion/retention, distributed abuse protection, exhaustive concurrency, realtime revocation, and physical-device review.

## Later phases

Future tests should cover marketplace/voucher reservations and redemptions, external gift-request records, repair, and consent. Continue concurrency and production authorization testing; physical iPhone behavior must be reported separately from browser emulation.
