# Private Beta privacy policy draft

**Not release-ready.** Identify the operator, contact address, applicable jurisdictions, age eligibility, providers, lawful basis and user rights, and obtain privacy/legal review before inviting anyone. This draft describes current implementation and verified restricted staging behavior. Production release remains pending.

## Information

LoveOS stores account email and profile details, partner links, shared activity and financial-game records, and any private or shared repair perspectives users enter. Supabase Auth manages passwords; the application does not receive payment credentials. Love Coins have no monetary value. Browser session credentials are accessible to same-origin scripts.

When enabled and consented to by both partners, AI mediation sends selected shared perspectives to the named provider and model. Unshared perspectives are not selected. See [AI processing notice](AI_PROCESSING_NOTICE.md). The Cloudflare Worker is configured and has been exercised with synthetic data, but AI remains disabled and the production app is not deployed. Do not submit real relationship content to hosted AI during this restricted test phase.

Reports are visible to trusted administrators, not the reported person. Their text can identify people even after an account is deleted. There is currently no moderator, emergency response, or automatic report-retention schedule.

## Sharing and deletion

Active partners can access records intended to be shared. Unbinding ends active access, cancels pending reward reservations, and redacts AI request snapshots/results; other historical records may remain. Deleting an account with the locally implemented password or email-code reauthentication removes its active and historical couples and their shared records **for both partners**, the Auth user and sessions, and its allowlist entry. Reports may remain. A hosted Google-only test account deletion and selected database cleanup checks passed. Comprehensive relationship-record cleanup, Storage and provider-side erasure, and backup handling remain unverified.

The proposed local retention behavior and outstanding work are in [data retention](DATA_RETENTION.md). No retention period or erasure guarantee should be promised until the missing operational and legal review is complete.

## Providers and contact

The intended free-tier providers are Supabase and Cloudflare. Interactive Google OAuth login and session restoration were verified on the restricted staging deployment. Gmail SMTP delivery was subsequently verified through an owner-controlled verification-code test. Provider policies, processing locations, logs, backups and any international transfers require review. The beta operator must publish a verified privacy contact and a process for access, correction, deletion and complaints before release.

## Owner-confirmed Beta operating settings

Confirmed on 2026-12-14.

- Operator display name: LoveOS.
- Operation: Independent individual developer.
- Initial Beta region: Malaysia.
- Minimum participant age: 18 years.
- Participation: Invitation-only and allowlisted.
- Service fee: Free (RM0).
- Public support and privacy contact:
  loveos3628@gmail.com.
- Adult mode and public community remain disabled.
- No real-money payment or cash redemption.
- Cloudflare Free plan confirmed by the owner.

These are owner-approved operational settings,
not a declaration of legal compliance.
The operator's legal identity, applicable legal
requirements, localized notices and operational
support procedures remain subject to review.

### Hosted verification update

Interactive Google OAuth, session restoration,
profile creation, Gmail code receipt and test
account deletion were verified on staging.

The tested account, sessions, profile,
allowlist entry and deletion challenges were
removed successfully.

These results cover the tested account only.
They do not establish comprehensive erasure
of all relationship records or provider backups.

Supabase hosts the database in Singapore.
Cloudflare provides application hosting and,
when separately enabled, AI processing.
Google provides OAuth and Gmail email delivery.

For privacy requests, access, correction,
deletion or complaints, contact
loveos3628@gmail.com.

Do not send passwords, verification codes or
unnecessary relationship details by email.

Provider references:
- https://supabase.com/privacy
- https://supabase.com/legal
- https://developers.cloudflare.com/workers-ai/platform/data-usage/
- https://policies.google.com/privacy
