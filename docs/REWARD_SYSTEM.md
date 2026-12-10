# Love Market reward system

## Status and scope

Phase 3C-1 is implemented and locally validated in the PWA with local Supabase. It adds 60 starter templates and a four-language catalog for Simplified Chinese, English, Traditional Chinese, and Malay. Partners can browse templates, import an editable copy, create a custom reward, edit, duplicate, explicitly enable/disable, or archive their couple's rewards.

This is a management catalog, not a redemption system. Imports, custom rewards, and duplicates begin disabled. Enabling only changes the catalog state; it does not reserve stock, debit Love Coins, create a voucher, or fulfill a reward. Redemption, reservations, stock consumption, redemption history, voucher effects, and Phase 3D external gift requests are not implemented. Love Coins remain virtual, non-purchasable, non-withdrawable, and without cash value.

## Persistence

Migration `20261209130000_phase3c1_reward_catalog.sql` creates:

- `reward_templates`: shared seeded copy and metadata, including localized names, descriptions, and consent guidance.
- `couple_rewards`: couple-owned editable copies with responsible partner, category, icon, Love Coin price, optional finite stock, availability dates, instructions, fulfillment notes, consent metadata, enabled state, and soft-archive timestamp.

Reward data is stored in local PostgreSQL, not browser storage. The UI reads the current personal Love Coin balance from the existing wallet overview; it does not maintain a client-side balance.

## Authorization and lifecycle

Authenticated clients have read grants only on both tables. RLS limits template reads to enabled templates for verified accounts and couple-reward reads to the active couple. Clients cannot insert, update, or delete reward rows directly.

Create, import, update, duplicate, enable/disable, and archive operations use security-definer RPCs. They require a verified active member, an active Mission or RPG mode, and an unpaused couple. The server checks the target reward's couple, the responsible partner's active membership, field bounds, date order, finite-stock quantity, and required consent text.

When `permission_lead` is set, only that member can create or manage rewards. When it is null, either active member can manage them. The shared `can_perform_couple_action` helper enforces this rule for both `reward.create` and `reward.manage`; UI visibility and disabled buttons are only presentation, never authorization.

Imports choose localized template text and copy consent metadata, but remain disabled until a manager explicitly enables them. Duplicates also remain disabled. Archive disables the reward and retains its row for couple visibility. Unbinding removes former-member access through active-couple RLS and server checks.

## Consent and limitations

Templates describe voluntary invitations and boundaries. In this phase, consent fields are descriptive metadata only: there is no accept/decline flow, consent-record lifecycle, redemption, or fulfillment action. The app must not treat a reward, price, enabled state, or Love Coin balance as consent or as an obligation to participate. Users can edit the copy; enforcement of a later acceptance/redemption lifecycle belongs to a separately tested slice.

The current local PWA has no hosted Supabase project, Cloudflare deployment, native package, paid service, or production feature flags. Hosted RLS/grants, provider configuration, production abuse controls, deletion/retention guarantees, device behavior, and current App Store rules remain release gates. Recheck official store policies before any native release.

## Validation evidence

`supabase/tests/reward_marketplace.sql` covers the 60-template catalog, localized import, disabled-by-default import/create/duplicate, editing, explicit enablement, archive behavior, consent and stock validation, no direct writes, designated-manager and equal-mode permissions, pause/mode denial, cross-couple isolation, and former-member access revocation.

The local four-user Playwright flow confirms that both partners can browse templates, a non-manager cannot import, the manager can import and edit a disabled draft, and a custom reward is saved disabled. `npm run test:db` passes 277 pgTAP assertions across eight SQL files. A targeted security review found no remaining vulnerabilities after correcting the permission-lead guard. These are local acceptance results, not hosted or production security verification.
