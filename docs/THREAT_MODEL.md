# Initial threat model

## Assets

Account credentials, couple membership, private conversations, relationship-repair records, consent, media, and future wallet/financial records.

## Trust boundaries

The browser is untrusted. Couple membership and client state are not authorization. Supabase policies and trusted Workers/RPCs must enforce access on every request.

## Threats to address before private features

- Cross-couple record access through missing or incorrect row-level policies.
- Invitation replay, guessing, unauthorized acceptance, and stale membership after unbinding.
- Client-side balance or approval tampering and duplicate submissions.
- Private data leaked by logs, analytics, caches, exports, or notification previews.
- AI processing without explicit, current, withdrawable consent.
- Abuse through automation, spam, or resource exhaustion.

Local pgTAP and Auth/PostgREST tests exercise verified-account checks, initial profile isolation, invitation checks, two-couple isolation, unbinding, and one competing-confirmation scenario. They do not prove protection against distributed abuse, all concurrency edge cases, realtime revocation, or leakage in future private features. Browser session tokens are exposed to same-origin scripts; PKCE links are bound to the initiating browser. No hosted backend has been tested.

## Phase 3B wallet threats and controls

- **Client balance tampering or ledger forgery:** authenticated roles have no wallet/ledger write grants. Transfers use verified RPCs; mission rewards derive from stored task/review rows and settle in the task-completion transaction.
- **Overdrafts, duplicate transfers, or cross-couple gifting:** transfer RPCs check active membership and the recipient, lock the couple and wallets, enforce amount/balance bounds, require an idempotency key with payload equality, and append paired ledger entries. Local tests include concurrent competing spends, cross-couple denial, and ledger reconciliation.
- **Duplicate or forged mission rewards:** a unique per-task settlement and unique mission source references prevent duplicate credit. Existing completed missions receive no historical credit; migration backfill creates only zero-balance wallets.
- **Former-member access:** wallet and transaction RLS depends on active membership; local DB, integration, and browser tests verify access denial after unbinding.

These are local acceptance controls, not a hosted security review. Exhaustive interleavings, high-volume load, migration rollout on hosted data, distributed abuse protection, and account deletion/retention remain release gates. Love Coin has no purchase, withdrawal, or cash conversion flow; reservations, redemptions, and marketplace records are not implemented.
