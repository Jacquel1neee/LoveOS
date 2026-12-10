# Love Rules agreement system

## Status

Phase 4A is implemented locally. It provides database-backed digital couple agreements, 60 editable starter rule templates, draft/edit/remove, submission, mutual approval, suspension, amendment, history, and lazy expiration.

An agreement is a voluntary relationship game arrangement, not a legal contract or automatically enforceable obligation.

## Agreement lifecycle

States:

- draft
- pending_approval
- active
- rejected
- cancelled
- suspended
- expired
- superseded
- archived

The creator submits a draft and records the creator's approval. The partner must independently approve with `decide_love_agreement`. Rejection sets the agreement rejected. Both approved records activate it.

Material amendment creates a new draft version and leaves the active source agreement active until the amendment is mutually approved. On approval, existing active agreements are superseded and the approved amendment becomes active.

The database enforces one active agreement per couple, one immutable version per couple/version pair, and two approval records before activation.

## Rule properties

Rules include category, name, description, applicable participants, Love Coin deduction example, challenge recommendation, severity, effective period, and status. Categories and severities are game metadata, not diagnoses or objective relationship judgments.

Rule templates are four-language editable copy. At least 60 templates are seeded. No template deduction is enforced automatically.

## Authorization

Agreement and approval reads are RLS-scoped to the active couple. Authenticated clients cannot directly insert, update, or delete agreement records. Create, submit, decide, amend, update, remove, suspend, and expire operations use verified-account RPCs.

Cross-couple and former-member access is denied. The creator cannot approve on the partner's behalf. A replayed create request returns the original agreement but does not create another version.

## Pause and unbinding

Suspended agreements block rule activity locally. Pause and unbinding remove or block active game obligations as the existing capability model specifies. Former members cannot decide, amend, or suspend old agreements after leaving the couple.

## Validation

The local database suite verifies 60 templates, draft/create, submit, mutual approval, creator self-approval denial, active rules, suspension, amendment versioning, rejection, cross-couple denial, direct-write denial, and former-member denial.

The latest standalone runtime validation passed all 10 plan assertions; its database suite passed 387 pgTAP assertions across 13 files.
