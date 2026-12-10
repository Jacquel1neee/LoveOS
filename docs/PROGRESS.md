# Development progress

## Current milestone

Phases 0–5 include locally accepted slices as described in the roadmap. Private Beta account safety is in progress and is not ready for deployment. LoveOS does not transfer money or collect payment credentials. The PWA remains the only implemented target. Work stays on the existing React, TypeScript, Vite, and local Supabase stack under the RM0 policy; no native packaging, paid service, hosted backend, or deployment is enabled.

### Private Beta checkpoint: Task 1 in progress

- Added a fail-closed Supabase Auth before-user-created hook, enabled in the local Auth configuration. It permits only explicitly allowlisted email addresses using the email or Google provider. The list is private and can be managed only by a trusted service role or database administrator; test fixtures add and remove their own entries.
- Local Auth integration tests verify that unlisted signup is rejected and allowlisted email signup succeeds. The hook itself restricts **new account creation**; a separate database guard checks the current verified email against the allowlist and checks the Auth session on guarded API paths. Removing an address denies those paths but does not itself revoke Auth tokens. Hosted signup must stay closed until the hosted hook and API connection identity are explicitly configured and tested.
- Unbinding now transactionally cancels pending reward redemptions, restores reserved Love Coins and finite reward stock, withdraws AI consent and redacts stored AI request snapshots/results. An insert-time couple lock prevents new AI snapshots from being inserted after unbinding. This does not delete perspectives, derived AI suggestions, other couple records, or provider-side data; exhaustive concurrent behavior has not been verified.
- Local partner blocking ends the active relationship and prevents blocked-pair invitations; either former partner can submit a private report. Reports are not monitored, can retain identifying free text after deletion, and have no automatic retention schedule. Unblocking does not reconnect a couple.
- Local account deletion requires a five-minute challenge and a newly authenticated session; it removes the account and its sessions, current allowlist entry, and all its active and historical couples and their shared records for **both** partners. It does not erase provider data or Storage objects. Google-only identity behavior and hosted erasure remain unverified.
- Added an email-code alternative to password reauthentication, using the same server-side deletion challenge and verifying the returned account identity. Isolated local Auth/PostgREST and Mailpit tests rejected a stale session and wrong code and successfully deleted after a valid emailed code, including with a synthetic Google-only identity. Actual Google OAuth and hosted email remain unverified; the local Auth service needs the new email template configuration when safely restarted.
- A separate isolated Auth and Mailpit check also verified email-code deletion with a PKCE client using persistent storage, matching the application's Auth configuration.
- Manually exercised email-code deletion in desktop Chromium against a separate local Auth/PostgREST and Mailpit stack: the UI displayed account deletion confirmation and the synthetic account was absent from the database afterward. The subsequent local sign-out request returned HTTP 403 after account/session deletion; the response body was not inspected. The Supabase client removes local state before that request and treats 403 responses as already signed out. This was not a physical iPhone or hosted test.
- Added a repeatable local Chromium regression for email-code deletion: it checks wrong-code rejection, successful deletion, database removal and loss of the local session. The fixture obtains a replacement code from the local Auth administrator rather than reading the email, so this test does not verify email-template delivery; the isolated manual check above covers that separately. The focused browser test and the full standalone runtime validation passed, including lint, typecheck, unit, security, database, integration and browser tests, build, and production dependency audit (10/10 assertions).
- Added an opt-in Google OAuth button for local development with a same-origin callback; the local provider is disabled by default, and production Auth remains disabled. Mocked UI tests passed, and a fresh isolated local Auth service rejected disabled Google authorization. No Google credentials, OAuth consent configuration, or real provider test exists.
- Added the exact `/account` callback to the local redirect allowlist. A fresh isolated Auth instance redirected a synthetic magic-link verification to that exact route; the actual Google callback flow is still unverified.
- Sign-out explicitly revokes all Auth sessions; tested guarded database paths deny revoked sessions even while their JWTs remain unexpired. This is not a claim about all RPCs, Realtime, Storage, or hosted deployment.
- Added a service-role-only retention cleanup for expired deletion challenges and reports resolved at least 90 days ago. Pending reports are retained; cleanup is not scheduled and the proposed retention period requires privacy/legal and operational review. The local database suite passed 507 assertions across 21 files after this migration.
- Added a disabled-by-default scheduled Worker for that cleanup. Ten mocked Worker tests passed, including disabled behavior, configuration validation and failure handling; lint, typecheck and 533 database assertions passed. Against an isolated fresh local Supabase instance, the Worker invoked real PostgREST using synthetic fixtures and removed an old resolved report while preserving a recent and a pending report. The cron is not deployed or active, and hosted scheduling and cleanup are unverified. Retention period, monitoring, Storage and provider erasure remain release gates.
- Extended that disabled Worker to also invoke the existing stale-AI and prior-day quota cleanup, so this cleanup can run even when no new AI requests are made. The calls are separate transactions, and the Worker surfaces a second-call failure without exposing provider details. Fourteen mocked Worker tests and 536 database assertions passed, including client denial, idempotency, stale-job expiration and preservation of current-day quota. The full standalone runtime validation passed all 10 assertions. The new two-call sequence has not been tested against hosted services.
- Withdrawing AI consent now clears the stored snapshot and result and invalidates both approvals. The UI permits withdrawal after authorization, during processing, and after completion; resuming requires a new request. Previously created suggestions and missions remain. The local database suite passed 512 assertions across 21 files; lint, typecheck, and five browser tests passed.
- Inspected local authenticated security-definer functions and RLS policies for indirect verified-account guards. The 18 functions without a direct guard call use private helpers that invoke it; seven indirect read policies rely on parent-table RLS. This is a local catalog inspection, not proof of exhaustive revocation or hosted security.
- Local real-Auth integration tests now verify that allowlist removal and global session revocation both hide an existing profile and deny the guarded expiration, gift-budget, challenge-wheel, and AI-request RPCs using an unexpired JWT. The two integration tests, lint, and typecheck passed; other API services and hosted behavior remain unverified.
- Local client RPCs now reject Cloudflare-labeled quota reservations and result publication; the existing local quota reservation also uses a database advisory lock. Local clients can still fabricate `ollama-local` results, and hosted AI remains disabled. Database tests passed 514 assertions across 21 files; no concurrent quota stress test has been run.
- Added a bounded, Zod-validating Workers AI adapter for the documented free-plan candidate model, with synthetic mock tests for results, invalid input, errors, and timeouts. Timeout does not cancel an already-started provider request.
- Implemented a local Worker handler and service-role-only database RPCs that verify Auth, allowlist/session, active couple, exact consent and a 20-per-UTC-day quota, recheck consent, and conditionally publish validated results. Quota entries survive account deletion and previous-day entries are removed opportunistically. A successful new reservation also expires processing requests older than five minutes; no scheduled cleanup is active. Local client Ollama publication is disabled by default in migrations and enabled by a local-only seed. Local integration tests use real Auth/PostgREST and mocked inference to cover missing consent, cross-user denial, withdrawal during inference and session revocation; hosted authorization and inference are unverified.
- Added a trusted-AI client helper that sends only a request ID and Auth token to an HTTPS Workers endpoint, rejects redirects and bounds responses and time. Twelve focused client tests and a local real-Auth/PostgREST integration test passed, including denial before mutual consent, partner denial, concurrent duplicate calls and withdrawal or session revocation during inference. The full standalone runtime validation passed all 10 assertions. A client timeout does not cancel server processing. The helper is not wired to the UI; hosted inference and production consent and Auth gates remain unverified.
- A local real-Auth integration test now sends two simultaneous Worker requests for the same approved mediation request and verifies exactly one provider invocation and one successful publication. All three integration tests, lint and typecheck passed. This does not test concurrent requests for different records at the global quota boundary.
- Separately, an isolated fresh local database ran 21 concurrent service-role reservations for approved requests from two couples: exactly 20 were reserved and one was denied, with 20 quota rows. This was one synthetic run, not exhaustive stress testing or hosted verification; the isolated instance was removed without resetting the shared database.
- The local database was migrated without resetting its existing volume. No hosted resources were configured or deployed.
- Replayed all 59 migrations in a separate fresh local Supabase instance without the development seed. The first attempt exposed a duplicate helper creation; changing the later migration to `create or replace` fixed the replay. The fresh database kept local AI publication disabled. The isolated instance was removed; the existing database was not reset. Hosted migration replay remains unverified.
- Deployment preparation now includes route-level splitting, Pages security headers, a user-controlled PWA update notice and a deployment script that deliberately blocks while release gates remain incomplete. The main bundle still triggers Vite's size warning. Pages behavior, first upgrade from the old auto-update worker and physical iPhones have not been tested.
- Added draft privacy, terms, AI processing and retention documents plus a release checklist and external setup instructions. They are not published or legally reviewed, and the operator/contact and moderation process remain unresolved.
- **Next unfinished task:** verify email-code reauthentication on a real Google-only identity, complete Storage/provider cleanup and exhaustive authorization and concurrency verification, and review and verify the disabled retention scheduler before enabling it. Complete production Auth and privacy gates before connecting the UI to the locally tested trusted AI client; hosted migration replay, Auth/RLS and actual provider inference remain unverified.

### Completed

- Verified the `f193192` foundation and retained the V5 cross-platform and app-store requirements.
- Implemented the responsive PWA shell, localization, themes, install manifest, service worker, and offline public route shell.
- Added local Supabase authentication, verified-email profile operations, invitation preview/acceptance, mutual couple confirmation, couple isolation, and independent unbinding.
- Added validated shared couple settings (name, relationship dates, theme) and separate member-private nickname/title preferences.
- Added mutual-approval relationship-mode proposals, server-side rejection of Adult Mode and incompatible permission modes, per-member game pause, partner-approved resume, scoped activity history, and fail-closed game capability checks.
- Expanded the couple dashboard and four-language UI. Couple state is polled; this is not realtime.
- Added the Phase 3A mission schema and 30 starter templates, with RLS-protected reads, revoked direct client writes, verified-account RPC mutations, server-calculated rating, lifecycle history, extension/dispute handling, and pause-aware task permissions.
- Replaced the mission placeholder with a localized four-language dashboard, creation form, task detail/actions, checklist, text submission/revision, review, dispute resolution, extensions, filters, statistics, and history.
- Added an account-deletion FK correction for designated permission leads, plus authorization hardening for overdue task expiration and persisted action reasons.
- Added 56 pgTAP mission assertions. The complete database suite now has 238 assertions across seven files, including 58 settings/modes/pause and 63 wallet assertions.
- Expanded the four-context browser flow to test two couples, shared/private settings, accepted/rejected mode proposals, pause/resume, mission lifecycle, wallet reward/gift/contribution flows, cross-couple isolation, former-member denial, and fixture cleanup.
- A targeted security review of the new settings/mode/pause/resume changes found no confirmed vulnerabilities. Hosted Supabase privileges, deployed RLS, and downstream game-action endpoints remain unreviewed.
- A targeted read-only security review of the Phase 3A mission changes found no confirmed vulnerabilities. Concurrent duplicate completion, hosted grants/deployment, and complete account deletion/retention were not verified.
- A targeted read-only security review of the Phase 3B wallet changes found no confirmed vulnerabilities. Hosted Supabase grants/RLS and deployment behavior, account deletion, and retention guarantees remain unreviewed.
- Fixed the offline mission route shell to retain its page heading and show the authentication-service status when no Supabase client is available.
- Added zero-balance personal and shared wallets, signed wallet transactions, RLS read policies, server-only mutations, idempotent partner gifts and shared contributions, and server-derived aggregates/history.
- Added atomic mission reward and approved-bonus settlement on creator completion; existing completed missions receive no historical credit. New couples get wallets at creation and existing couples are backfilled with three zero-balance wallets.
- Added the four-language `/wallet` route and home balance summary, paginated/type/date-filtered history, confirmation/error states, insufficient-balance feedback, and cache removal when no active couple remains.
- Added 63 wallet pgTAP assertions and extended the local integration flow to race two overspending transfers after an actual mission reward. Extended the four-user Chromium flow to cover reward persistence, gifts, shared contributions, insufficient balance, cross-couple denial, and former-member denial.
- Added the Phase 3B account-cleanup migration for actor-linked ledger rows after an E2E teardown exposed that the restrictive FK prevented fixture deletion.
- Added Phase 3C-1 reward tables, 60 four-language starter templates, RLS-scoped reads, server-only create/import/update/duplicate/enable/disable/archive RPCs, and four-language market management UI.
- Corrected the reward capability guard so designated permission leads alone can create/manage rewards when a lead is assigned; couples without a lead retain both-member management. The targeted Phase 3C-1 security review found no remaining vulnerabilities.
- Added 39 reward-market pgTAP assertions and extended the four-user browser flow to cover template browsing, non-manager denial, disabled import/edit, custom draft creation, and existing couple isolation.
- Fixed the competing-confirmation PostgreSQL deadlock with a consistent participant-pair lock order and an active-pair unique index. The integration test now includes replayed same-invitation confirmation and 20 repeated fresh-fixture iterations pass without 40P01.
- Added Phase 3C-2 reward redemption, immutable snapshots, atomic available/reserved point accounting, finite-stock reservation/release, accept/reject/cancel/fulfillment/settlement/refund/expiration states, and real two-context browser coverage.
- Added Phase 3C-3 Love Inventory, settlement-triggered voucher issuance, available/used/expired/revoked states, usage history, the supported mission-extension effect, and the `/inventory` four-language UI. Mission retry is explicitly unavailable and unsupported effects are not advertised.
- Added Phase 3D external gift requests, integer MYR cents, accept/reject/cancel/paid/acknowledge/expire/dispute states, no real transfer or credential collection, RLS/direct-write protection, and the `/gifts` four-language UI.
- Added Phase 4A Love Rules with 60 templates, versioned agreement drafts, immutable rule copies, mutual approval records, amendment, suspension, lazy expiration, direct-write denial, and the `/rules` four-language UI.
- Added Phase 4B violations and deductions with explanations, appeals, cancellation/rejection, equal mutual confirmations, exact-once settlement/reversal, limits, and the `/deductions` four-language UI.
- Added Phase 4C 80 safe challenge templates, voluntary challenge lifecycle, submission/review/withdrawal, weighted/idempotent wheel selection, and the `/challenges` four-language UI.
- Added Phase 5A relationship repair invitations, active/completed states, 60 repair templates, private perspectives, explicit sharing, and the `/repair` repair-center UI.

### Phase 2 local acceptance matrix

| Acceptance criterion | Implementation evidence | Test evidence | Status | Remaining blocker |
|---|---|---|---|---|
| Local Supabase configuration and migrations | Versioned local migrations; local Auth/PostgREST configuration | 362 pgTAP assertions; Auth/PostgREST integration | PASS locally | Hosted project/configuration is a release gate |
| Authentication, verification, recovery, and profile management | Local email auth and password recovery; owner-only display-name profile | Auth browser journey; verified-account and profile database tests | PASS for local scope | OAuth providers and expanded avatar/profile onboarding remain future/release work |
| Invitation, mutual binding, and independent unbinding | Server-side invitation and membership RPCs; former members lose active membership | Four-user/two-couple Playwright journey; DB tests | PASS locally | Account deletion, retention policy, and realtime cache revocation remain release gates |
| Shared settings and private member preferences | Couple fields are shared; nickname/title are member-scoped | pgTAP privacy/isolation assertions; browser read-back and partner check | PASS locally | Hosted RLS/grants need a separate review |
| Approved modes, role permissions, and pause/resume | Approval RPCs, fail-closed game capability checks, per-member pause | pgTAP approval, self-approval, role, pause, and resume checks; browser acceptance | PASS locally | Downstream task/game RPCs must enforce these checks when introduced |
| RLS and cross-couple isolation | Active membership gates couple data; no direct client writes to membership | Two-couple database and browser tests | PASS locally | Hosted configuration and exhaustive concurrency remain unverified |
| Integration and browser coverage | Local services use real Auth/PostgREST and independent users | Integration test plus 5 Chromium E2E tests, including four-user missions and wallet transfers | PASS locally | Physical iPhone and external providers are not tested |

**Category A — Local implementation blockers:** None against the defined Phase 2, Phase 3A, Phase 3B, Phase 3C-1, Phase 3C-2, and Phase 3C-3 local acceptance scopes. Expanded onboarding, avatars, rebinding, and broader concurrency are tracked separately.

**Category B — Future dependent-module requirements:** Phase 3D external gift-request records and future game/AI actions remain separate slices. Reward reservation/redemption and voucher inventory are locally implemented.

**Category C — Production and release requirements:** Hosted Supabase/RLS/grants review, provider OAuth and external email, a complete account-deletion/retention workflow, distributed abuse controls, realtime/cache revocation, production security review, physical-device checks, current App Store compliance review, and explicit deployment approval remain outstanding. They are not claimed complete and do not block local Phase 3B development.

### Not implemented / release blockers

- This remains a local-only development implementation. Hosted Supabase, Cloudflare services, OAuth providers, native adapters, physical-device behavior, production rate limits, and deployment are not configured.
- Expanded profile onboarding, complete account-deletion/retention coverage, actual Google OAuth verification, broader abuse prevention, exhaustive concurrency/deadlock testing, realtime revocation, and hosted security review remain outstanding. These are not assertions of production readiness.
- Phase 3–5 local slices are implemented as described above; hosted AI, chat, and later-phase workflows are not implemented. No real-money services or entitlements exist.
- Authentication sessions remain in browser storage, accessible to same-origin scripts; this is not native secure storage or XSS protection.
- Full dependency audit still reports four moderate development/build-chain advisories in the Vite PWA/Workbox dependency tree. No forced incompatible downgrade was applied. Production-only audit reports zero vulnerabilities.
- Physical iPhone installation, hosted security behavior, and app-store compliance have not been verified.

### Validation

After the local Google OAuth UI and disabled provider configuration, standalone runtime validation passed all 10 assertions, including 61 unit tests, four integration tests, the database and browser suites, build and the production dependency audit. The provider was tested only in its disabled state; real Google OAuth remains unverified.

After the email-code deletion change, standalone runtime validation passed all 10 assertions, including 58 unit tests, four integration tests, the database and browser suites, build and the production dependency audit. Actual Google OAuth and hosted email were not tested.

After the scheduled retention Worker was added, standalone runtime validation passed all 10 assertions, including 56 unit tests, the database and integration suites, browser acceptance, build and the production dependency audit. The isolated retention/PostgREST check used synthetic reports; no hosted cron has been run.

After PWA and deployment-preparation changes, standalone runtime validation (`mode: standalone`, `retryCount: 0`) passed all 10 assertions: lint, typecheck, 46 unit tests, security, database, integration, browser acceptance, build and production dependency audit. Five focused update-notice tests passed, including first installation, cross-tab activation and timeout. The guarded Pages script correctly refused deployment even with confirmation. Actual hosted headers and inference were not tested.

After the trusted Worker changes, standalone runtime validation (`mode: standalone`, `retryCount: 0`) passed all 10 assertions, including lint, typecheck, 41 unit tests, security, database, integration, browser, build, and production audit checks. The local database suite passed 533 assertions across 21 files; three integration tests and five browser tests passed. `git diff --check` passed.

Earlier checkpoint `62778cc` validation:

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- Latest standalone TypeScript runtime validation (`mode: standalone`, `retryCount: 1`) — passed all 10 assertions after the final migrations. Its local eval plan's unnecessary `npm ci` setup was removed; all assertions were retained.
- `npm test` — passed, 32 tests across 13 files.
- `npm run test:security` — passed, 7 tests.
- `npm run test:db` — passed, 454 pgTAP assertions across 17 files.
- `npm run test:integration` — passed, 1 test.
- `npm run test:e2e` — passed, 5 browser tests across the app and authentication/couple suites.
- `npm run lint`, `npm run typecheck`, `npm run build`, and `npm audit --omit=dev` — all passed in the standalone plan.
- `npm audit --omit=dev` — passed, 0 production vulnerabilities.
- Full `npm audit` — 4 moderate development/build-chain advisories; do not force the incompatible downgrade suggested by npm.
- `git diff --check` — passed.

### Next

Verify email-code reauthentication on a Google-only identity, review and enable retention scheduling only after approval, complete Storage/provider cleanup, and perform exhaustive authorization/concurrency verification. For Task 2, verify quota concurrency and the deployed Worker/hosted Auth boundary, and connect the client only after production privacy and safety gates are complete. Cloudflare and hosted AI remain unconfigured; no deployment is authorized.
