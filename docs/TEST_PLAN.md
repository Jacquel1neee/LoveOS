# Test plan

## Current Phase 1 coverage

- Unit/component tests for navigation, language selection, theme selection, and phase-gated states.
- TypeScript, lint, and production build checks.
- PWA manifest/icon assertions, generated service-worker check, and offline public-route navigation in Chromium.

The current unit suite passes 17 tests, along with 3 PWA shell Chromium E2E tests, lint, strict typecheck, and production build. Production dependency audit is clean; development build dependencies have four moderate advisories (see `KNOWN_LIMITATIONS.md`).

## Phase 2 completed (local acceptance)

With the local Supabase stack running, `npm run test:db` runs 277 pgTAP assertions across eight files (175 Phase 2/3A assertions, 63 wallet assertions, and 39 reward-market assertions). The 58 settings/modes/pause assertions cover verified-account checks, shared/private settings, date/theme validation, couple isolation, mutual mode approval, Adult Mode denial, capability authorization, pause-reason privacy, pause/resume, activity history, and unbinding. `npm run test:integration` uses four temporary local accounts, verifies email using local Mailpit, exercises Auth and PostgREST for two couples, races a wallet overspend, and races confirmations for one recipient. Fixtures are deleted afterward. Chromium tests exercise local registration, email confirmation, profile persistence, password reset and a four-context journey for invitations, settings, modes, pause/resume, wallet rewards/transfers, isolation and unbinding. The four-user journey uses administrator credentials only to create and delete its isolated fixture users.

## Phase 3A missions

The mission database suite adds 56 pgTAP assertions for verified access, mode gating, draft visibility, direct-write denial, task transitions, checklist completion, weighted rating, revision/resubmission, dispute handling, extensions, game-pause behavior, cross-couple reads/writes, unbinding access revocation, and denial of expiration without Mission mode. The four-user browser journey covers role-limited creation, draft publication, accept/start, checklist and text submission, revision, weighted review, completion after refresh, history, cross-couple read denial, and former-member read denial. The same browser test cleans up its synthetic users and mission row. These tests are local acceptance evidence, not production readiness.

## Phase 3B wallets

The wallet database suite adds 63 pgTAP assertions for zero wallet creation, amount and balance caps, verified-member/mode/pause checks, signed ledger entries, idempotency, direct-write denial, atomic mission reward and bonus settlement, reconciliation, cross-couple isolation, unbinding, and former-member denial. A separate transactional migration check verifies existing couples receive three zero wallets and that completed historical tasks create no ledger/reward settlement rows. The integration test completes an actual mission to fund a personal wallet, then races two simultaneous contributions whose combined amount exceeds that balance; exactly one succeeds, the other reports insufficient funds, and resulting wallet balances/ledger entries are checked. The four-user browser flow verifies reward and transfer persistence after refresh, receipt and shared-wallet history, insufficient-balance rejection without debit, cross-couple denial, and former-member denial. These tests run only against local Supabase.

## Phase 3C-1 reward catalog

`supabase/tests/reward_marketplace.sql` verifies all 60 templates, four-language copy, localized import, disabled-by-default import/create/duplicate, editing and explicitly enabling a draft, archive behavior, consent and stock validation, no direct writes, designated-lead and equal-mode permissions, pause/mode denial, cross-couple denial, and former-member revocation. The complete local database suite has 313 assertions across nine SQL files after adding reward redemption coverage.

## Couple confirmation concurrency

The integration suite races replayed same-invitation confirmations and competing invitations accepted by one recipient. It checks active relationship, couple, wallet, and isolation state after each path. After migration `20261209140000_couple_confirmation_lock_order.sql`, the normal suite passed and 20/20 repeated fresh-fixture iterations passed with no PostgreSQL 40P01 deadlock.

## Phase 3C-2 reward redemption

`supabase/tests/reward_redemption.sql` covers request/reserve/accept/reject/cancel/submit/confirm/refund/expire states, immutable snapshots, finite stock, balance availability/reservation, duplicate settlement/refund denial, direct-write denial, pause, cross-couple, and former-partner access. The integration suite races simultaneous redemption requests against one personal wallet and finite stock. The four-user browser flow confirms redeem, incoming accept/reject, fulfillment submission, recipient confirmation, and reservation visibility.

## Phase 3C-3 Love Inventory

The inventory database suite verifies settlement-triggered issuance, supported item types, duplicate consumption denial, direct-write denial, ownership/couple isolation, lazy expiration, and usage history. Browser acceptance verifies an issued wish invitation is shown in `/inventory` and can be consumed once. Mission retry remains explicitly unavailable, and mission extension consumption follows the existing mission-extension RPC and pending-extension rules.

## Phase 3D external gifts

The external-gift database suite verifies MYR integer cents, idempotent replay, payer/recipient/couple authorization, requested/accepted/paid/acknowledged/rejected/cancelled/expired/disputed transitions, direct-write denial, cross-couple isolation, and former-member access. Browser acceptance creates, accepts, marks paid, and acknowledges an RM10 request. No real transfer, credential, or proof upload flow exists.

## Phase 4A Love Rules

The agreement database suite verifies 60 starter templates, draft creation, rule copy, submission, creator self-approval denial, partner approval, active rules, suspension, amendment versioning, source-agreement preservation until mutual approval, rejection, cross-couple denial, direct-write denial, and former-member access.

## Phase 4B Love Deductions

The deduction suite verifies mutual confirmation, matching final amounts, expiry, explanation/appeal/cancel/reject states, exact-once settlement and reversal, available/reserved balance separation, limits, direct-write denial, cross-couple and former-member access.

## Phase 4C Love Challenges

The challenge suite verifies 80 templates, create/accept/decline/submit/complete/withdraw states, direct-write denial, cross-couple and former-member access, wheel entry creation and idempotent spin selection.

## Phase 5A relationship repair

The repair suite verifies invitation accept/decline/more-time/withdraw/complete states, private drafts, explicit share visibility, direct-write denial, cross-couple isolation, and former-member access. The browser suite verifies mobile repair navigation and the implemented repair-center heading.

## Phase 5C local AI

The AI suite verifies canonical shared snapshots, both-partner consent, stale snapshot invalidation, quota, direct-write denial, withdrawal, and invalid result rejection. A real Ollama `qwen3:4b` synthetic request passed Zod structured-result validation. Mock and real provider evidence are reported separately. Cloudflare has no hosted inference claim.

Phase 5D verifies completed AI results can create mutually approved repair suggestions and existing Love Mission records. It rejects unapproved, stale, duplicate, or cross-couple suggestion conversion.

## Phase 5C AI mediation

The AI suite verifies dual consent, exact canonical snapshots, quota reservation, consent withdrawal, stale snapshot invalidation, direct-write denial, cross-couple isolation, structured result publication, and private snapshot redaction.

Genuine Ollama inference was executed with synthetic text and `qwen3:4b`. The JSON schema format response was validated with Zod. Mocked provider tests are not represented as real provider inference.

## Phase 5B repair programs

The repair-program suite verifies seven program templates, 60 task templates, mutual program/activity approval, existing-mission handoff, private/reflected sharing, pause/withdrawal, direct-write denial, cross-couple isolation, and repair-mission account cleanup. The browser flow creates a reconciliation, records a private perspective, selects a program, mutually approves an activity, and creates an existing mission task.

Production gates still include hosted configuration and privileges, provider OAuth/email, full account deletion/retention, distributed abuse protection, exhaustive concurrency, realtime revocation, and physical-device review.

## Later phases

Future tests should cover marketplace/voucher reservations and redemptions, external gift-request records, repair, and consent. Continue concurrency and production authorization testing; physical iPhone behavior must be reported separately from browser emulation.
