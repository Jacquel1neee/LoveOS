# Data retention and cleanup draft

**Not release-ready.** Time periods are proposed operational behavior, not a legal determination. No hosted cleanup schedule or backup/provider erasure has been verified.

| Data | Current local behavior |
|---|---|
| Auth account and sessions | Deletion after password or email-code reauthentication removes the user and Auth sessions. Passwordless email reauthentication was tested locally; A hosted Google-only account deletion flow and actual Gmail code receipt were subsequently verified. |
| Couple records | Unbinding removes active access but retains other historical records. Account deletion removes all couples involving that user and their shared records for both partners. Local deletion coverage includes an unsettled reward, challenge-wheel spin history and a settled deduction; hosted cleanup remains unverified. |
| Pending reward reservations | Unbinding cancels unsettled redemptions and reconciles wallet reservations and finite stock transactionally. |
| AI snapshots, results and approvals | Consent withdrawal and unbinding redact snapshots/results and withdraw approvals. Separate suggestions and missions are retained. Data already sent to a provider cannot be recalled. |
| Reports | Pending reports remain; resolved reports become eligible for deletion 90 days after resolution. A service-role cleanup must be invoked. A scheduled Worker is deployed but cleanup execution remains disabled; no moderator exists. Text may remain identifying after account deletion. |
| Deletion challenges | Expired challenges are removed by the same service-role cleanup. |
| Cloud AI quota records | Daily reservations survive account deletion. The existing AI cleanup removes records from prior UTC days after a subsequent successful reservation; the deployed retention Worker is configured to invoke it daily after explicit activation. |
| Storage, provider data and backups | No complete erasure implementation or hosted verification exists. Do not enable uploads or promise provider/backup erasure before implementing and testing these paths. |

Review the period and enable, test and monitor scheduled cleanup before release. The prepared Worker invokes the report/challenge cleanup and the existing AI cleanup, which expires up to 100 stale processing requests per invocation and removes prior-day quota records. Current-day reservations remain. The two calls are separate transactions: a failure in the second does not roll back the first; retries are safe. It does not erase provider data, Storage, backups or AI-derived content. Never run the local development seed against production.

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

### Owner-selected retention policy

Resolved reports: Eligible for cleanup
90 days after resolution.

Pending reports: Not automatically deleted
by the current retention implementation.

Expired deletion challenges and stale AI
processing records are handled by the
existing cleanup functions.

Previous-day AI quota records are eligible
for cleanup. Current-day records remain.

Retention Worker:
loveos-private-beta-retention

Deployment version:
706514c8-486f-473b-b935-966a6eaf9073

Schedule: Daily at 03:15 UTC,
11:15 Malaysia time.

RETENTION_ENABLED=false.

The Worker is deployed but automated
database deletion remains disabled.

Local retention tests: 14 passed.
Hosted cleanup RPC permissions verified.

Actual hosted scheduled cleanup and monitoring
remain subject to acceptance testing.

No immediate provider-side, backup or
complete derived-content erasure is promised.
