# Love Deduction system

## Status

Phase 4B is implemented locally. It supports alleged violation reports, explanations, appeals, cancellation/rejection, mutual confirmation, exact-once Love Coin settlement, reversal, lazy expiration, and an actual deduction dashboard.

No accusation is presented as an established fact until the mutual resolution workflow confirms it.

## State machine

- reported
- awaiting_response
- explanation_submitted
- disputed
- appeal_submitted
- confirmed
- deducted
- rejected
- cancelled
- expired
- reversed

The reporter creates a report from an active agreement rule and an active couple member. The reported participant may explain, appeal, reject, or cancel. Both participants confirm the final amount. Only the second confirmation settles the deduction.

## Wallet accounting

Settlement removes only available points:

`available -= final_lc`

Reserved reward points are not touched. `total_spent` increases by the final amount. A negative `rule_deduction` ledger entry and one `love_deduction_records` row are created transactionally.

Reversal restores available points, decreases settled spending, and appends a positive `deduction_reversal` ledger entry exactly once.

If the amount exceeds available balance, the deduction is rejected. Zero-value deductions do not create a wallet record. Daily, weekly, and monthly limits are checked when their configured limit is greater than zero.

## Authorization

Direct table writes are revoked and RLS reads are couple-scoped. The RPC verifies verified active membership, active agreement/rule, event period, both participant roles, idempotency, expiry, and rule/agreement limits.

Both confirmation amounts must match. An expired report cannot settle. Unbinding revokes active-member access and cannot leave a usable settlement RPC.

## Validation

The database suite covers mutual confirmation, same-amount confirmation, expiry guard, explanation, cancellation, settlement, reversal, available/reserved separation, direct-write denial, cross-couple and former-member behavior.

The latest standalone runtime validation passed all 10 plan assertions; its database suite passed 387 pgTAP assertions across 13 files.
