# Development progress

## Current milestone

Phase 1 is complete; Phase 2 is in progress. The PWA remains the only implemented target. Work stays on the existing React, TypeScript, Vite, and local Supabase stack under the RM0 policy; no native packaging, paid service, hosted backend, or deployment is enabled.

### Completed

- Verified the `f193192` foundation and retained the V5 cross-platform and app-store requirements.
- Implemented the responsive PWA shell, localization, themes, install manifest, service worker, and offline public route shell.
- Added local Supabase authentication, verified-email profile operations, invitation preview/acceptance, mutual couple confirmation, couple isolation, and independent unbinding.
- Added validated shared couple settings (name, relationship dates, theme) and separate member-private nickname/title preferences.
- Added mutual-approval relationship-mode proposals, server-side rejection of Adult Mode and incompatible permission modes, per-member game pause, partner-approved resume, scoped activity history, and fail-closed game capability checks.
- Expanded the couple dashboard and four-language UI. Couple state is polled; this is not realtime.
- Added 58 pgTAP assertions for settings, mode approval and permissions, pause/resume, activity, privacy, cross-couple isolation, and unbinding. The complete database suite now has 119 assertions across five files.
- Expanded the four-context browser flow to test two couples, shared/private settings, accepted and rejected mode proposals, pause/resume, authorization differences, isolation, and unbinding.
- A targeted security review of the new settings/mode/pause/resume changes found no confirmed vulnerabilities. Hosted Supabase privileges, deployed RLS, and downstream game-action endpoints remain unreviewed.

### Not implemented / release blockers

- This remains a local-only development implementation. Hosted Supabase, Cloudflare services, OAuth providers, native adapters, physical-device behavior, production rate limits, and deployment are not configured.
- Full profile onboarding, account deletion/recovery operations beyond the existing local password reset, broader abuse prevention, exhaustive concurrency/deadlock testing, realtime revocation, and hosted security review remain outstanding.
- Missions, rewards, wallets, agreements, relationship repair, AI, chat, and other later-phase workflows are not implemented. Mode permissions are foundations only; they do not activate game workflows. Phase 3 is blocked.
- Authentication sessions remain in browser storage, accessible to same-origin scripts; this is not native secure storage or XSS protection.
- Full dependency audit still reports four moderate development/build-chain advisories in the Vite PWA/Workbox dependency tree. No forced incompatible downgrade was applied. Production-only audit reports zero vulnerabilities.
- Physical iPhone installation, hosted security behavior, and app-store compliance have not been verified.

### Validation

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test` — passed, 16 tests.
- `npm run test:security` — passed, 7 checks.
- `npm run test:db` — passed, 119 pgTAP assertions across five files (including 58 settings/modes/pause assertions).
- `npm run test:integration` — passed, one local Auth/PostgREST flow covering verified accounts, two couples, and competing confirmation.
- `npm run build` — passed; PWA service worker and install manifest generated. Vite reports a non-fatal JavaScript bundle over 500 kB.
- `npm run test:e2e` — passed, 5 Chromium tests: 3 PWA shell tests, local authentication/password recovery, and a four-user/two-couple Phase 2 acceptance journey.
- `npm audit --omit=dev` — passed, 0 production vulnerabilities.
- Full `npm audit` — 4 moderate development/build-chain advisories; do not force the incompatible downgrade suggested by npm.
- `git diff --check` — passed.

### Next

Continue Phase 2 only: complete profile onboarding, broaden concurrency and revocation tests, review abuse/rate-limit and account-deletion requirements, and document the hosted-backend security gates before any external configuration. Keep private shared content and unfinished game modules unavailable in production. Do not start Phase 3 or add paid services/native packaging without authorization.
