# Love Inventory and voucher system

## Status

Phase 3C-3 is implemented locally. Successfully fulfilled reward redemptions atomically issue one inventory item based on the redeemed reward category. Inventory and usage history are stored in local Supabase and exposed through the `/inventory` route.

This slice implements:

- voucher ownership and quantity
- acquisition source tied to a fulfilled redemption
- available, used, expired, and revoked states
- activation/consumption and usage history
- the reconciliation, date, wish, companion, memorial, and decorative types
- a supported mission-extension effect
- explicitly unavailable retry, double-points, deduction-shield, pet, furniture, and future mechanics

## Voucher types

The database stores:

- `reconciliation_voucher`
- `mission_extension_voucher`
- `mission_retry_voucher`
- `date_invitation_voucher`
- `wish_invitation_voucher`
- `companion_invitation_voucher`
- `romantic_memorial_card`
- `decorative_collectible`

Settlement mapping is category-based:

- relationship repair -> reconciliation voucher
- game vouchers -> mission extension voucher
- romantic activities -> date invitation voucher
- entertainment -> wish invitation voucher
- daily affection -> companion invitation voucher
- virtual collectibles -> decorative collectible
- other categories -> wish invitation voucher

## Effects

The mission extension effect calls the existing `transition_mission_task(request_extension)` RPC with a task ID, proposed due date, and reason, then marks the voucher used. The effect remains atomic with existing mission extension validation and unique pending-extension rules.

Simple invitation and memorial vouchers consume as an inventory action. A reconciliation voucher does not require forgiveness and does not change relationship consent.

The mission retry voucher remains visible but is deliberately unavailable. No retry reopens a mission or reissues mission rewards. Unsupported effects are rejected and recorded, not advertised as working.

## Authorization

Inventory and usage tables use active-couple RLS and authenticated read grants. Clients cannot insert, update, or delete inventory directly. The settlement trigger issues inventory atomically after state becomes fulfilled. Consumption verifies the owner, active couple, available state, and expiration. Replaying consumption finds the item already used and rejects it.

Unbinding removes active-member read access. Former partners cannot consume inventory. Cross-couple and direct-write access are tested locally.

If a fulfilled redemption is refunded, available source inventory is revoked atomically and a revoked usage-history row is written. Items already consumed remain in used state and are not restored or usable again.

## Expiration

Inventory has an optional expiry timestamp. An authenticated lazy-expiration RPC marks the user's expired available items and appends usage history. This is not a configured background scheduler.

## Validation

The database suite verifies issuance after settlement, supported and unavailable effects, duplicate consumption denial, direct-write denial, cross-couple/former-member isolation, and usage history. Browser acceptance verifies that an issued wish invitation appears in the inventory page and can be consumed once.
