# Private Beta release checklist

This is a release gate, not evidence that a deployment exists. Do not deploy, push, activate paid services or invite participants without explicit authorization.

Latest hosted checkpoint (2026-12-14): Supabase has migrations 1–63. A controlled mail test used a synthetic account and allowlist row; both were removed afterward, and a hosted count query returned zero Auth users and allowlist entries. Google is enabled; public signup and anonymous sign-in are disabled. The production `site_url` and three production redirects remain configured. The existing staging `/account` route returns HTTP 200, but staging callback redirects are not allowlisted. Supabase reports Gmail SMTP enabled at `smtp.gmail.com:465`; a synthetic OTP send returned HTTP 200 (previous probes before credential rotation returned HTTP 500). A deliberately invalid code was rejected with HTTP 403 and the generic `otp_expired` category. Actual mailbox receipt, successful code validation and separate expiry rejection remain unverified pending owner inbox access. The local Magic Link template contains `{{ .Token }}`; the hosted email body is not exposed by the safe config comparison. The database hook function grants execution only to `supabase_auth_admin`; hosted hook activation still needs direct confirmation. Selected synthetic tests previously verified cross-couple isolation, account deletion after fresh-session reauthentication, global logout revocation, consent withdrawal/redaction and cleanup; these are not exhaustive. The final-prompt AI acceptance passed all four locales. Current-day account-wide Cloudflare analytics report 587.1 Neurons across four inferences; the account subscriptions API returned no subscriptions, and the Workers AI Free allowance is 10,000 Neurons/day. The Worker remains disabled. The retention Worker is not deployed. Staging has preview deployments only; the production `/account` route returns HTTP 404. These selected checks do not complete the release gates.

- [ ] Complete local account-safety work: verify email-code reauthentication for an actual Google-only identity, comprehensive cleanup, abuse response and exhaustive concurrency tests. Review and verify the disabled scheduled retention Worker before enabling it.
- [ ] Review and publish localized [privacy](PRIVACY_POLICY.md), [terms](TERMS_OF_SERVICE.md), [AI notice](AI_PROCESSING_NOTICE.md) and [retention](DATA_RETENTION.md), including operator contact and eligibility.
- [ ] Create only authorized free Supabase and Cloudflare resources; check current quotas and prohibit paid-plan activation. Keep service keys and OAuth secrets out of the browser and repository.
- [ ] Replay migrations on a new isolated Supabase project without applying `supabase/seed.sql`; verify RLS, grants, PostgREST connection identity, allowlist hook, revoked sessions and cross-couple isolation on the hosted project.
- [ ] Complete hosted Auth verification: provider and redirect configuration are verified, but interactive Google login/callback and session restoration remain untested. Public signup is denied with signup disabled; the database hook function/grant exist, but verify its hosted Auth Hooks activation separately. A post-rotation OTP send returned HTTP 200, but actual receipt and valid-code verification remain open. Confirm receipt and code validation through the owner-controlled inbox, then verify invalid and expired code denial. The hosted Magic Link body remains unverified. Do not enable public registration.
- [ ] Review trusted Worker grants, secret blast radius, quota concurrency, provider terms and actual free-tier model behavior. A bounded synthetic run with the final prompt passed schema/language checks and semantic spot checks in all four locales. The Worker was restored to disabled and returned HTTP 503; fixtures and today’s reservations were cleaned. Cloudflare account analytics report 587.1 Neurons across four requests today and the account subscriptions endpoint returned no subscriptions; the billable-usage plan endpoint returned HTTP 403. The exact Workers plan is not independently confirmed. Keep AI disabled until the plan, owner privacy/provider review and human locale review are confirmed.
- [ ] Complete hosted server-side authorization and release gates before opting into the default-off, origin/project-pinned production Auth client. Test hosted session restoration, revocation, recovery, deletion, callbacks and Mobile Safari. Publish a reviewed localized AI notice and independently verify the endpoint/Worker before enabling `AI_ENABLED` or the AI frontend build flag. The Worker is deployed with `AI_ENABLED=false` and returned HTTP 503 on the disabled check.
- [ ] Verify Cloudflare Pages headers, SPA routes, PWA update/offline behavior and policy links. Earlier restricted-staging checks passed sampled SPA routes, manifest, service worker and icons, plus a 390px layout and static-only offline shell. The Pages API currently lists preview deployments only and no production deployment; production app behavior is unverified. Physical-device installation/update, offline behavior on iOS and authentication remain unverified.
- [ ] Run all documented checks, a security review and two independent physical iPhone acceptance flows; approve a rollback and support process.

## 2026-12-14 — Manual hosted acceptance

Completed:
- Restricted staging displayed successfully on iPhone Safari.
- Interactive Google OAuth sign-in completed.
- Hosted Auth session and profile creation verified.
- Session persisted after closing and reopening Safari.
- Owner confirmed actual Gmail verification code receipt.
- Test account deletion completed.
- Post-deletion counts: zero users, sessions, profiles,
  couples, allowlist entries and deletion challenges.
- Retention Worker deployed with RETENTION_ENABLED=false.
- Retention Worker version:
  706514c8-486f-473b-b935-966a6eaf9073.
- Retention unit tests: 14 passed.
- Full unit/component tests: 120 passed across 24 files.
- Security tests: 8 passed.
- Database assertions: 556 passed across 21 files.
- TypeScript and ESLint passed.
- Hosted cleanup RPC grants verified:
  anon=false, authenticated=false, service_role=true.

Remaining:
- Owner privacy and operational policy approval.
- Cloudflare Free plan confirmation.
- Hosted retention execution and monitoring.
- Remaining hosted authorization and expiry checks.
- Production deployment and acceptance.
- AI provider/privacy approval and activation.
- Approved real-user enrollment.
- Two-device installed PWA acceptance.

AI and retention execution remain disabled.
These results do not constitute exhaustive security
or legal compliance verification.
