# Love Market reward system

## Status and scope

Phase 3C-1 and Phase 3C-2 are implemented and locally validated in the PWA with local Supabase. The catalog adds 60 starter templates and four-language browsing. Partners can import, create, edit, duplicate, enable/disable, and archive rewards. Phase 3C-2 adds the server-authoritative redemption lifecycle, atomically reserved Love Coin balances and finite stock, accept/reject/cancel/fulfillment/confirmation, lazy expiration, and authorized refunds.

Love Coins remain virtual, non-purchasable, non-withdrawable, and without cash value. Voucher effects and Phase 3D external gift requests remain unimplemented.

## Persistence

Migration `20261209130000_phase3c1_reward_catalog.sql` creates:

- `reward_templates`: shared seeded copy and metadata, including localized names, descriptions, and consent guidance.
- `couple_rewards`: couple-owned editable copies with responsible partner, category, icon, Love Coin price, optional finite stock, availability dates, instructions, fulfillment notes, consent metadata, enabled state, and soft-archive timestamp.

Migration `20261209150000_phase3c2_reward_redemption.sql` creates `reward_redemptions` and reservation, settlement, and refund transaction types. Migration `20261209160000_wallet_redemption_transaction_constraint.sql` extends the wallet ledger transaction/amount constraints to include zero-value reservation markers, negative settlement entries, and positive refund entries.

Reward data is stored in local PostgreSQL, not browser storage. The UI reads the current personal Love Coin balance from the existing wallet overview; it does not maintain a client-side balance.

## Authorization and lifecycle

Authenticated clients have read grants only on both tables. RLS limits template reads to enabled templates for verified accounts and couple-reward reads to the active couple. Clients cannot insert, update, or delete reward rows directly.

Create, import, update, duplicate, enable/disable, and archive operations use security-definer RPCs. They require a verified active member, an active Mission or RPG mode, and an unpaused couple. The server checks the target reward's couple, the responsible partner's active membership, field bounds, date order, finite-stock quantity, and required consent text.

When `permission_lead` is set, only that member can create or manage rewards. When it is null, either active member can manage them. The shared `can_perform_couple_action` helper enforces this rule for both `reward.create` and `reward.manage`; UI visibility and disabled buttons are only presentation, never authorization.

Imports choose localized template text and copy consent metadata, but remain disabled until a manager explicitly enables them. Duplicates also remain disabled. Archive disables the reward and retains its row for couple visibility. Unbinding removes former-member access through active-couple RLS and server checks.

## Redemption lifecycle

The server snapshot is immutable for a redemption:

- reward name and description
- price
- responsible partner
- redemption instructions
- consent requirements

Allowed states are:

`requested -> accepted -> fulfillment_submitted -> fulfilled`

Alternative states are `rejected`, `cancelled`, `expired`, `refunded`, and `disputed`.

The requester reserves points and stock during `requested`. The responsible partner accepts or rejects and submits fulfillment. The requester confirms submitted fulfillment, which consumes the reserved points and stock exactly once. The requester or responsible partner may refund a fulfilled redemption under the reward-manager guard. Rejection, cancellation, or lazy expiration releases points and stock exactly once.

At reservation: available decreases by price and reserved increases by price. At settlement: reserved decreases by price and total spent increases by price. The available balance does not decrease twice. At rejection/cancellation/expiration: available increases by price and reserved decreases by price. At refund: available increases by price, reserved remains zero, and total spent decreases by price.

## Consent and limitations

Templates describe voluntary invitations and boundaries. Consent fields are copied into the redemption snapshot. Refusal or withdrawal does not create a deduction or penalty. The UI does not conceal intimate-content restrictions or package an intimate reward for unsupported native distribution. Adult private rewards remain gated by future compliance and eligibility work.

The current local PWA has no hosted Supabase project, Cloudflare deployment, native package, paid service, or production feature flags. Hosted RLS/grants, provider configuration, production abuse controls, deletion/retention guarantees, device behavior, and current App Store rules remain release gates. Recheck official store policies before any native release.

## Validation evidence

`supabase/tests/reward_marketplace.sql` covers the 60-template catalog, localized import, disabled-by-default import/create/duplicate, editing, explicit enablement, archive behavior, consent and stock validation, no direct writes, designated-manager and equal-mode permissions, pause/mode denial, cross-couple isolation, and former-member access revocation.

`supabase/tests/reward_redemption.sql` covers reservation, acceptance, rejection, cancellation, fulfillment, settlement, refund, lazy expiration, duplicate settlement/refund prevention, pause, direct-write denial, cross-couple isolation, former-member revocation, and settled inventory issuance.

The local four-user Playwright flow confirms that both partners can browse templates, a non-manager cannot import, the manager can import/edit/enable an invitation, the requester redeems it, the responsible partner accepts and submits fulfillment, and the requester confirms settlement. `npm run test:db` passes 313 pgTAP assertions across nine SQL files. These are local acceptance results, not hosted or production security verification.
