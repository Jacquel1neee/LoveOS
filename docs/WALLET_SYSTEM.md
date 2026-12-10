# Love Coin wallet system

## Status and scope

Phase 3B is implemented for local PWA and local Supabase acceptance only. No hosted project, paid service, native package, or production deployment is configured. Love Coin is a virtual, non-purchasable, non-withdrawable game point with no cash conversion value.

The current slice provides one personal wallet per couple member and one shared couple wallet, all initialized at zero. The wallet page shows server-backed available/reserved balances, earned/spent/received totals, day/week/month aggregates, and paginated transaction history with type and date filters. The home page shows personal and shared balances. The four-language UI supports voluntary gifts from one member's personal wallet to their partner and voluntary contributions to the shared wallet.

Phase 3C-1 provides the reward catalog and management slice. Phase 3C-2 adds reward reservations and settlements. Phase 3C-3 issues inventory from successfully settled redemptions. Phase 3D adds external MYR gift-request status workflows only; it does not debit Love Coin or execute real money. See `REWARD_SYSTEM.md`, `VOUCHER_SYSTEM.md`, and `GIFT_SYSTEM.md`. Daily check-ins, event awards, unsupported game effects, and real-money payment integrations remain outside the current implementation.

## Persistence and migration

- `20261209110000_phase3b_wallet.sql` creates `wallets`, `wallet_transactions`, server-side transfer idempotency records, mission settlement guards, RLS, RPCs, and wallet initialization.
- `20261209120000_phase3b_wallet_account_cleanup.sql` makes actor-linked wallet ledger rows follow the existing couple/account cleanup behavior.
- Existing couples receive exactly three zero-balance wallets (one personal wallet per member plus one shared wallet). Migration setup does not credit any task already completed before wallet support.
- New couple rows create their three wallets before active-member rows are inserted. The trigger does not rely on active membership already existing.
- Wallet reads use TanStack Query in memory. Wallet balances and transactions are not persisted in local storage or service-worker caches.

## Reward settlement

Completing an approved, reviewed mission task credits the assigned member's personal wallet with the task's stored base reward plus the bonus stored in its latest approved review. The mission transition invokes database settlement in the same transaction as the status change. The base and bonus are recorded as separate positive ledger rows, and a task-level uniqueness guard and unique source references prevent a second settlement. If the wallet cap or another settlement invariant fails, the task remains uncompleted because the transaction rolls back.

Task base and bonus are each bounded by the mission rules at 10,000 LC; the valid combined maximum is 20,000 LC. No historical credit is issued for tasks already completed before the wallet migration. A zero-value base or bonus does not create a zero-amount ledger row.

## Transfers and authorization

`gift_love_coins` and `contribute_to_shared_wallet` are the only client-callable write operations in this slice. Each operation requires a verified active member, an active Mission or RPG mode, participation not paused, a bounded positive integer amount (1–10,000 LC), and an idempotency key. Gifts require the other verified member of the same active couple; self-gifting and cross-couple recipients are rejected. Optional messages are limited to 500 characters by the database and 280 by the UI.

The server locks the couple and involved wallets, rechecks balances/caps, updates both wallets, and appends paired signed ledger rows atomically. Replaying a key with the same payload returns its original group; changing any request field for that key is rejected. Competing transfers cannot spend the same available funds twice. The browser has no direct insert, update, or delete grants on wallets or ledger entries.

RLS restricts a member to their personal wallet plus the active couple's shared wallet. Ledger visibility follows visibility of the associated wallet. The overview RPC runs as the caller and derives period aggregates from ledger entries. Unbinding removes active-member read and write access while retaining couple records. This local RLS behavior is not a hosted authorization review.

## Ledger shape and reconciliation

Ledger amounts are signed integers: mission rewards, bonuses, gift receipts, and shared contributions are positive; gift sends and shared contributions out are negative. Each transfer appends two rows with a shared group ID and idempotency reference. Wallet balances reconcile to the sum of ledger amounts; lifetime earned, spent, and received totals are separately reconciled against their relevant transaction types. The ledger is append-only for normal application operations; clients cannot edit or delete historical entries. Couple/account deletion can cascade-delete the associated records under the existing cleanup behavior.

## Validation evidence

The local database suite includes 63 wallet pgTAP assertions covering zero creation, transfer and reward bounds, verified membership, mode/pause enforcement, idempotency, append-only grants, atomic mission settlement, RLS isolation, ledger reconciliation, unbinding, and former-member access. A separate transactional migration check seeded a completed task before wallet setup and verified three zero wallets with no historical ledger or settlement rows. With Phase 3C-1, the complete database suite has 277 assertions across eight SQL test files.

The local Auth/PostgREST integration flow mints a test balance through the actual mission lifecycle, then sends two simultaneous shared-wallet transfers whose combined amount exceeds that balance. It verifies exactly one request succeeds, the other reports insufficient funds, and both wallet balances and ledger rows reconcile. The four-user Chromium flow also verifies reward catalog browsing, role-restricted template import, editable disabled drafts, and custom reward creation, alongside wallet persistence, partner gifting, shared contributions, cross-couple denial, and former-member denial. Synthetic accounts are removed after the flow.

These are local acceptance tests only. Hosted Supabase grants/RLS, high-volume load, exhaustive deadlock analysis, an account-deletion UX and retention policy, and physical-device behavior remain release gates. The existing couple-confirmation integration race showed one transient SQLSTATE 40P01 failure before passing on rerun; see `KNOWN_LIMITATIONS.md`.

A targeted read-only security review of the Phase 3B wallet changes found no confirmed vulnerabilities. Hosted grants/RLS and deployment behavior, account deletion, and retention guarantees were outside the review scope.
