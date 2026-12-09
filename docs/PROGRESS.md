# Development progress

## Current milestone

Phase 1, Phase 2, Phase 3A (Love Missions), and Phase 3B (Love Coin wallet/ledger) are implemented and locally validated. Phase 3C marketplace/vouchers and 3D external gift-request records are queued as separate roadmap slices. The PWA remains the only implemented target. Work stays on the existing React, TypeScript, Vite, and local Supabase stack under the RM0 policy; no native packaging, paid service, hosted backend, or deployment is enabled.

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

### Phase 2 local acceptance matrix

| Acceptance criterion | Implementation evidence | Test evidence | Status | Remaining blocker |
|---|---|---|---|---|
| Local Supabase configuration and migrations | Versioned local migrations; local Auth/Postgres configuration | 238 pgTAP assertions; Auth/PostgREST integration | PASS locally | Hosted project/configuration is a release gate |
| Authentication, verification, recovery, and profile management | Local email auth and password recovery; owner-only display-name profile | Auth browser journey; verified-account and profile database tests | PASS for local scope | OAuth providers and expanded avatar/profile onboarding remain future/release work |
| Invitation, mutual binding, and independent unbinding | Server-side invitation and membership RPCs; former members lose active membership | Four-user/two-couple Playwright journey; DB tests | PASS locally | Account deletion, retention policy, and realtime cache revocation remain release gates |
| Shared settings and private member preferences | Couple fields are shared; nickname/title are member-scoped | pgTAP privacy/isolation assertions; browser read-back and partner check | PASS locally | Hosted RLS/grants need a separate review |
| Approved modes, role permissions, and pause/resume | Approval RPCs, fail-closed game capability checks, per-member pause | pgTAP approval, self-approval, role, pause, and resume checks; browser acceptance | PASS locally | Downstream task/game RPCs must enforce these checks when introduced |
| RLS and cross-couple isolation | Active membership gates couple data; no direct client writes to membership | Two-couple database and browser tests | PASS locally | Hosted configuration and exhaustive concurrency remain unverified |
| Integration and browser coverage | Local services use real Auth/PostgREST and independent users | Integration test plus 5 Chromium E2E tests, including four-user missions and wallet transfers | PASS locally | Physical iPhone and external providers are not tested |

**Category A — Local implementation blockers:** None against the defined Phase 2, Phase 3A, and Phase 3B local acceptance scopes. Expanded onboarding, avatars, blocking/rebinding, and broader concurrency are tracked separately.

**Category B — Future dependent-module requirements:** Phase 3C marketplace/voucher reservations and redemption, Phase 3D external gift-request records, and future game/AI actions remain separate slices. Reserved balances stay zero until a reservation workflow is implemented.

**Category C — Production and release requirements:** Hosted Supabase/RLS/grants review, provider OAuth and external email, a complete account-deletion/retention workflow, distributed abuse controls, realtime/cache revocation, production security review, physical-device checks, current App Store compliance review, and explicit deployment approval remain outstanding. They are not claimed complete and do not block local Phase 3B development.

### Not implemented / release blockers

- This remains a local-only development implementation. Hosted Supabase, Cloudflare services, OAuth providers, native adapters, physical-device behavior, production rate limits, and deployment are not configured.
- Expanded profile onboarding, a complete account-deletion UI/retention policy, broader abuse prevention, exhaustive concurrency/deadlock testing, realtime revocation, and hosted security review remain outstanding. These are not assertions of production readiness.
- Phase 3A and 3B are complete locally. Marketplace/vouchers, reservations/redemptions, external gift requests, agreements, relationship repair, AI, chat, and other later-phase workflows are not implemented. No real-money services or entitlements exist.
- Authentication sessions remain in browser storage, accessible to same-origin scripts; this is not native secure storage or XSS protection.
- Full dependency audit still reports four moderate development/build-chain advisories in the Vite PWA/Workbox dependency tree. No forced incompatible downgrade was applied. Production-only audit reports zero vulnerabilities.
- Physical iPhone installation, hosted security behavior, and app-store compliance have not been verified.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 17 tests.
- `npm run test:security` — passed, 7 checks.
- `npm run test:db` — passed, 238 pgTAP assertions across seven files (58 settings/modes/pause, 56 mission, and 63 wallet assertions).
- `npm run test:integration` — passed, one local Auth/PostgREST flow covering verified accounts, two couples, and competing confirmation.
- `npm run build` — passed; PWA service worker and install manifest generated. The main JavaScript bundle is 589.07 kB; Vite reports a non-fatal over-500-kB chunk warning.
- `npm run test:e2e` — passed, 5 Chromium tests: 3 PWA shell tests, local authentication/password recovery, and a four-user/two-couple journey including mission and wallet flows.
- Standalone TypeScript runtime validation — passed, 10/10 assertions: home route, lint, typecheck, unit/security/database/integration/browser tests, production build, and production dependency audit.
- `npm audit --omit=dev` — passed, 0 production vulnerabilities.
- Full `npm audit` — 4 moderate development/build-chain advisories; do not force the incompatible downgrade suggested by npm.
- `git diff --check` — passed.

### Next

Phase 3B wallet/ledger local acceptance and its targeted security review are complete. Checkpoint this slice before starting Phase 3C marketplace/vouchers or Phase 3D external gift requests. Continue recording the production gates above; do not deploy, add paid services, or add native packaging without authorization.
