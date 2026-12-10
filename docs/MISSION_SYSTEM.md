# Love Mission system

## Status and scope

Phase 3A is implemented and validated against the local PWA and local Supabase stack. It is not a hosted or production release. The application stores tasks, submissions, reviews, and history in PostgreSQL; browser storage is not used as mission persistence.

The four-language dashboard supports mission creation, starter templates, status filtering and counts, checklist work, text submissions, revision requests, weighted ratings, dispute resolution, deadline extensions, pause/resume, cancellation, and a per-task history. The seed includes 30 templates. Template labels and application copy are localized in Simplified Chinese, English, Traditional Chinese, and Malay.

## Lifecycle

The primary path is:

`draft → published → accepted → in_progress → submitted → reviewed → completed`

Additional supported states are `declined`, `cancelled`, `expired`, `paused`, `extension_requested`, `revision_requested`, and `disputed`. The database transition RPC validates each transition and records it in `mission_task_history`. A submission can be sent back for revision and submitted again. An assigned member may dispute an approved rating; the task creator can uphold it or request a revision.

Only published tasks past their due date are automatically marked expired when a verified member invokes the dashboard's “Update overdue missions” action. No scheduled job runs in the background. Daily/weekly/monthly are categories, not recurrence rules.

## Persistence and authorization

The schema is added by:

- `20261209070000_phase3a_love_missions.sql` — template/task data, checklist, submissions, reviews, extensions, disputes, history, RLS, and trusted RPCs.
- `20261209080000_phase3a_mission_rating_helper.sql` — private rating helper with a restricted function search path.
- `20261209090000_account_deletion_mode_cleanup.sql` — cascades stale mode proposals and the couple when its designated permission lead is deleted, avoiding invalid permission-mode rows.
- `20261209100000_phase3a_mission_authorization_hardening.sql` — limits persisted action reasons and requires Mission-mode capability to expire tasks.

All task records are couple-scoped. RLS allows only active members of that couple to read them; assignees cannot read drafts. Authenticated clients have no direct table-write grants. Creation, transitions, checklist changes, scoring, and expiration use verified-account security-definer RPCs. The server verifies couple membership, task roles, the active `mission` or `rpg` mode, permission-lead restrictions, and pause state. UI visibility is not an authorization boundary.

If either partner pauses game participation, new creation/accept/start/review actions are blocked. Existing work can still be submitted; decline, cancellation, and overdue-expiration handling remain available where the task state permits. Unbinding removes active membership, which removes access through RLS while retaining the couple's records. Account deletion itself is not exposed as an application workflow; the FK changes support cleanup but do not define a full retention/deletion policy.

## Rating and rewards

The default criteria are Quality (60%) and Effort (40%). The database validates that scores match the configured criteria, computes the weighted score, and assigns a grade: SS (95+), S (90+), A (80+), B (70+), C (60+), otherwise D. The creator may request a revision instead of approving.

Base and bonus reward values are configured on each task. When an approved review is followed by the creator completing the task, a database trigger credits the assignee's personal wallet with the configured base amount plus the approved bonus, in the same transaction as the completion. Each amount is capped at 10,000 LC, so a valid combined reward can be 20,000 LC. Reward and bonus are recorded as separate signed ledger entries; failed settlement rolls back the task completion. Existing tasks already completed before wallet support are not credited retroactively. See `WALLET_SYSTEM.md`.

## Deliberate limitations

- Submissions are text-only. There is no attachment, camera, photo-library, voice, or file-upload flow.
- There is no recurrence scheduler, reminder, push notification, or background expiration job.
- Mission polling uses the existing query refresh pattern; this is not realtime delivery.
- Love Coins have no cash value and cannot be purchased, withdrawn, or redeemed in this phase. Wallet reservations and marketplace redemption remain unimplemented.
- A targeted read-only local security review found no confirmed vulnerabilities; concurrent duplicate completion, hosted Supabase, OAuth providers, production rate limits, physical-device behavior, and production security remain unverified.
- The Phase 3C-1 reward catalog is a separate local slice. Redemption, reservations, vouchers, external gift requests, AI features, and native Capacitor packaging remain unimplemented.

## Validation evidence

The local database suite covers creation, draft visibility, transitions, checklist requirements, weighted rating, revisions, disputes, extensions, pause restrictions, couple isolation, access revocation after unbinding, and atomic wallet settlement. The four-user Playwright flow covers creation through completion and refresh/history, reward credit, partner gifting, shared-wallet contribution, cross-couple denial, and former-member denial. See `TEST_PLAN.md`, `WALLET_SYSTEM.md`, and `PROGRESS.md` for the latest executed command results.
