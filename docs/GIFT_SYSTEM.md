# External Love Gift requests

## Status

Phase 3D is implemented locally. It supports voluntary requests for MYR gift funds between partners without processing money or collecting payment credentials.

LoveOS does not independently verify external payments, charge a bank account, collect OTP or password data, or transfer funds. `mark_love_gift_paid` and `recipient_acknowledged` are mutual workflow states only.

## Workflow

States:

`requested -> accepted -> sender_marked_paid -> recipient_acknowledged`

Alternative states:

- `rejected`
- `cancelled`
- `expired`
- `disputed`

The requester identifies the payer and recipient. Payer and recipient must be the two active couple members, and each state is authorized by the relevant role.

Amounts are integer MYR cents. UI limits are RM1–RM5000. The database supports 100–500000 cents. Initial UI presets can be RM5, RM10, RM20, RM30, RM50, RM100, RM200 and RM500; custom amounts use the bounded cents field.

## Persistence

`love_gift_requests` stores the couple, requester, payer, recipient, integer cents, MYR currency, purpose, message, idempotency key, state, timestamps, and 30-day expiry. RLS reads only active couple records. Direct writes are revoked and all transitions use verified RPCs.

Idempotent replay returns the original gift request. A replay with changed payer, recipient, amount, purpose or message is rejected.

## Consent

Declining a gift request has no relationship penalty or Love Coin effect. A gift request is separate from intimate obligations and cannot replace consent. Disputes remain records, not automatic payments or deductions.

## Validation

The database suite covers create/replay, cross-couple and direct-write denial, accept/reject/cancel, payer-paid marking, recipient acknowledgment, lazy expiration, dispute state, unbinding, and former-member access. The browser flow creates, accepts, marks paid, and acknowledges an RM10 request.

## Monthly budget

Each member can set a private couple-scoped MYR monthly budget. The summary reports current-month marked-paid or acknowledged cents, remaining cents, and an at-limit warning. It does not verify or execute real-world payment.
