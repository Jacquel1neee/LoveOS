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

## Phase 3C-1 reward catalog threats and controls

- **Unauthorized reward management:** security-definer RPCs require verified active membership, approved Mission/RPG mode, an unpaused couple, and the server-side capability guard. A designated permission lead is enforced by that guard; a null lead allows either member.
- **Cross-couple reads and writes:** reward records are scoped by active-couple RLS and every mutation binds the target reward to the caller's active couple. Clients have no direct insert/update/delete grants.
- **Invalid or misleading reward terms:** database constraints and RPC validation bound price, text, dates, finite stock, consent copy, and responsible-member identity. Imported, duplicated, and custom rewards are disabled drafts; enabling is explicit.
- **Unintended debit or fulfillment:** no redemption, reservation, stock consumption, voucher effect, or wallet debit exists in this slice.

Local pgTAP covers manager-role behavior, both-member behavior when no lead is assigned, mode and pause enforcement, direct-write denial, cross-couple isolation, and access revocation after unbinding. The targeted Phase 3C-1 security review found no remaining vulnerabilities after correcting the reward-manager guard omission. These are local acceptance controls, not a hosted security review. Exhaustive interleavings, high-volume load, migration rollout on hosted data, distributed abuse protection, and account deletion/retention remain release gates. Love Coin has no purchase, withdrawal, or cash conversion flow.

## Couple confirmation concurrency

- **Invitation replay or duplicate binding:** confirmation revalidates the invitation after stable participant-pair locks, and `private.active_members.user_id` plus the active-pair unique index prevent duplicate active relationship state.
- **Lock inversion:** acceptance/cancellation use participant locks, confirmation/unbinding use ordered pair locks, and invitation/couple rows are locked only after those advisory locks.
- **Wallet initialization race:** the couple and wallet trigger execute in the same confirmation transaction. Wallet unique indexes prevent duplicate personal/shared rows for the same couple and owner.

The integration suite confirms replayed and competing invitation behavior. 20/20 repeated fresh-fixture iterations passed with no 40P01; hosted and exhaustive interleavings remain unverified.

## Phase 3C-2 reward redemption threats

- **Overspending or overselling:** reservation locks the requester wallet and reward row, verifies available balance and stock, updates both atomically, and creates an idempotency-bound redemption row.
- **Duplicate settlement/refund:** state transitions and row locks ensure only one settlement or refund can progress. Settlement subtracts reservation, total spending, and stock once.
- **Unauthorized fulfillment:** only the snapshot responsible partner can accept or submit; only the snapshot requester can confirm; refunds require an authorized manager/requester/responsible participant.
- **Cross-couple/former-member access:** all mutations bind the redemption to the caller's active couple and RLS/current membership gates reads. Unbinding does not leave a usable active reservation record.
- **Expiration race:** lazy expiration and settlement both lock the redemption row. An expired redemption cannot settle; a concurrent settlement that wins prevents expiration release.

## Phase 3C-3 inventory threats

- **Duplicate inventory issuance:** inventory is unique by source redemption and the settlement trigger is idempotent.
- **Unauthorized or duplicate consumption:** ownership, active-couple RLS, available state, expiration, and row locks are required. Replaying consumption rejects an item already used.
- **Cross-couple effects:** inventory RPCs verify owner and active couple before invoking simple consumption or mission extension.
- **Refund misuse:** refund revokes available source inventory and writes usage history in the refund transaction. Already-consumed items remain consumed and cannot be reused.

## Phase 3D external gift threats

- **Unauthorized gift requests:** payer, recipient, and requester IDs must belong to the active couple and recipient/payer roles must match the couple.
- **Idempotency replay:** identical replay returns the original request; changed payer, recipient, amount, purpose or message is rejected.
- **Fake transfer verification:** marking paid and acknowledging are mutually visible status states only. LoveOS does not verify or execute transfers.
- **Cross-couple/former-member access:** RLS and RPC couple checks scope requests; unbinding removes active reads and mutations.
