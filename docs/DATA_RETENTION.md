# Data retention and cleanup draft

**Not release-ready.** Time periods are proposed operational behavior, not a legal determination. No hosted cleanup schedule or backup/provider erasure has been verified.

| Data | Current local behavior |
|---|---|
| Auth account and sessions | Deletion after password or email-code reauthentication removes the user and Auth sessions. Passwordless email reauthentication was tested locally; Google-only identity behavior and hosted email are not verified. |
| Couple records | Unbinding removes active access but retains other historical records. Account deletion removes all couples involving that user and their shared records for both partners. |
| Pending reward reservations | Unbinding cancels unsettled redemptions and reconciles wallet reservations and finite stock transactionally. |
| AI snapshots, results and approvals | Consent withdrawal and unbinding redact snapshots/results and withdraw approvals. Separate suggestions and missions are retained. Data already sent to a provider cannot be recalled. |
| Reports | Pending reports remain; resolved reports become eligible for deletion 90 days after resolution. A service-role cleanup must be invoked. A scheduled Worker is prepared but disabled and undeployed; no moderator exists. Text may remain identifying after account deletion. |
| Deletion challenges | Expired challenges are removed by the same service-role cleanup. |
| Cloud AI quota records | Daily reservations survive account deletion; after a subsequent successful reservation, cleanup removes records from prior UTC days. No independent schedule exists. |
| Storage, provider data and backups | No complete erasure implementation or hosted verification exists. Do not enable uploads or promise provider/backup erasure before implementing and testing these paths. |

Review the period and enable, test and monitor scheduled cleanup before release. The prepared Worker only invokes the existing report/challenge cleanup; it does not erase provider data, Storage, backups, AI-derived content or quota records. Never run the local development seed against production.
