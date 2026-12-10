# Private Beta release checklist

This is a release gate, not evidence that a deployment exists. Do not deploy, push, activate paid services or invite participants without explicit authorization.

The authorized Free Supabase project has all 61 migrations and a configured signup hook; signup remains disabled. Selected hosted checks passed with two synthetic couples. The authorized Pages project has no application deployment. The configured AI Worker remains disabled; initial synthetic SEA-LION inference failed and the adapter fix requires retesting. No checklist item below is implied complete by those partial results.

- [ ] Complete local account-safety work: verify email-code reauthentication for an actual Google-only identity, comprehensive cleanup, abuse response and exhaustive concurrency tests. Review and verify the disabled scheduled retention Worker before enabling it.
- [ ] Review and publish localized [privacy](PRIVACY_POLICY.md), [terms](TERMS_OF_SERVICE.md), [AI notice](AI_PROCESSING_NOTICE.md) and [retention](DATA_RETENTION.md), including operator contact and eligibility.
- [ ] Create only authorized free Supabase and Cloudflare resources; check current quotas and prohibit paid-plan activation. Keep service keys and OAuth secrets out of the browser and repository.
- [ ] Replay migrations on a new isolated Supabase project without applying `supabase/seed.sql`; verify RLS, grants, PostgREST connection identity, allowlist hook, revoked sessions and cross-couple isolation on the hosted project.
- [ ] Configure Auth URLs, verified free email delivery and the email-code template, and test both allowed and denied signups and hosted deletion. Default Supabase SMTP is limited to organization-team addresses and two messages per hour and is not production delivery. Google sign-in is local-only and mock-tested; real Google OAuth is not configured.
- [ ] Review trusted Worker grants, secret blast radius, quota concurrency, consent withdrawal, provider terms and actual free-tier model behavior. The local Worker and gated UI exist, but require clean migration replay, hosted Auth/RLS review and synthetic live-inference tests. SEA-LION is not on Cloudflare's documented JSON Mode list; verify real output handling.
- [ ] Complete hosted server-side authorization and release gates before opting into the default-off, origin/project-pinned production Auth client. Test hosted session restoration, revocation, recovery, deletion, callbacks and Mobile Safari. Publish a reviewed localized AI notice and independently verify the endpoint/Worker before enabling `AI_ENABLED` or the AI frontend build flag. Workers AI is still unconfigured.
- [ ] Verify Cloudflare Pages headers, SPA routes, PWA update/offline behavior and policy links at the deployed origin; verify cleanup and error monitoring.
- [ ] Run all documented checks, a security review and two independent physical iPhone acceptance flows; approve a rollback and support process.
