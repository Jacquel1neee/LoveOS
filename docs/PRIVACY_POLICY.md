# Private Beta privacy policy draft

**Not release-ready.** Identify the operator, contact address, applicable jurisdictions, age eligibility, providers, lawful basis and user rights, and obtain privacy/legal review before inviting anyone. This draft describes current local behavior and intended hosting, not a deployed service.

## Information

LoveOS stores account email and profile details, partner links, shared activity and financial-game records, and any private or shared repair perspectives users enter. Supabase Auth manages passwords; the application does not receive payment credentials. Love Coins have no monetary value. Browser session credentials are accessible to same-origin scripts.

When enabled and consented to by both partners, AI mediation sends selected shared perspectives to the named provider and model. Unshared perspectives are not selected. See [AI processing notice](AI_PROCESSING_NOTICE.md). The Cloudflare Worker is configured and has been exercised with synthetic data, but AI remains disabled and the production app is not deployed. Do not submit real relationship content to hosted AI during this restricted test phase.

Reports are visible to trusted administrators, not the reported person. Their text can identify people even after an account is deleted. There is currently no moderator, emergency response, or automatic report-retention schedule.

## Sharing and deletion

Active partners can access records intended to be shared. Unbinding ends active access, cancels pending reward reservations, and redacts AI request snapshots/results; other historical records may remain. Deleting an account with the locally implemented password or email-code reauthentication removes its active and historical couples and their shared records **for both partners**, the Auth user and sessions, and its allowlist entry. Reports may remain. Google-only identity behavior, Storage and provider-side erasure, backup handling and hosted verification remain unverified.

The proposed local retention behavior and outstanding work are in [data retention](DATA_RETENTION.md). No retention period or erasure guarantee should be promised until the missing operational and legal review is complete.

## Providers and contact

The intended free-tier providers are Supabase and Cloudflare. Google OAuth is enabled in hosted Auth configuration and its authorization redirect was checked, but no Google identity login has completed. Gmail SMTP is configured, but Auth rejected credentials during controlled delivery testing. Provider policies, processing locations, logs, backups and any international transfers require review. The beta operator must publish a verified privacy contact and a process for access, correction, deletion and complaints before release.
