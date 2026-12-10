# Deployment

No deployment has been configured or performed. Production target: Cloudflare Pages + Workers and Supabase, with a Cloudflare-provided HTTPS subdomain, subject to verified free-tier eligibility.

Require explicit authorization before publishing code, opening registration, provisioning cloud resources, or deploying. Store secrets only in provider secret configuration and never commit them. Complete privacy, security, limits, and smoke-test checklists before public release.

## Preparation only

The local Auth configuration uses the `public.before_beta_user_created` hook and a private allowlist. This configuration is not automatically proof of hosted enforcement. Keep hosted registration disabled until the hook is enabled in the hosted Auth configuration and negative/positive signup tests pass. Populate the allowlist using a trusted database administrator or the service-role-only management RPC; never put the service role credential in a frontend or a committed file. Existing-account access, email changes and session revocation are not yet restricted by this hook.

1. Once authorized and Phase 2 release gates are complete, create a Supabase project on its free plan and verify the current quotas, project pause/deletion terms, and spending controls in the official [Supabase pricing documentation](https://supabase.com/pricing). No project has been created.
2. Review migrations, back up any existing data, and apply reviewed migrations through an authorized production migration workflow. Test RLS and isolation against the hosted project using dedicated test accounts; do not reset a production database.
3. Configure verified email, the actual HTTPS site URL and an explicit allowlist of production verification and recovery redirect URLs. Configure email delivery, rate limits, privacy and account deletion before opening registration. Local Auth PKCE callbacks are `/account/verified` and `/account/reset`, but production behavior and routes must be reviewed and tested first.
4. Google OAuth requires the user's authorized Google Cloud project, consent configuration, provider client ID and secret, and Supabase's exact provider callback URL. Configure secrets only in the provider's protected settings, never in the browser or chat. Apple and native OAuth remain future work.
5. Once explicitly authorized, connect the repository to Cloudflare Pages, select the Vite build command `npm run build` and output directory `dist`, configure HTTPS and SPA fallback behavior, and verify current [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/). Do not deploy or enable paid services without approval.
6. Only the Supabase project URL and client-safe publishable/anon key may become frontend configuration. The current authentication client deliberately refuses hosted URLs and is disabled in production builds; cloud configuration alone will not enable login. Never place service-role or OAuth client secrets in `VITE_` variables or browser bundles.

Local implementation and local tests are not cloud configuration, production testing, or release. No external resources have been provisioned.
