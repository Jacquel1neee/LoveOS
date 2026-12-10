# Database concurrency and lock ordering

## Confirmation lock order

Migration `20261209140000_couple_confirmation_lock_order.sql` establishes one lock strategy for invitation acceptance, confirmation, cancellation, and unbinding:

1. Acquisition of a participant/user advisory lock or the ordered participant-pair advisory locks happens before row-locking a relationship record.
2. A participant pair is represented by two transaction-scoped advisory locks for the lexicographically ordered UUID pair.
3. Invitation rows are re-read and revalidated after the pair/user locks are acquired.
4. Couple rows are re-read and revalidated after the pair locks are acquired.
5. A stable active-pair partial unique index prevents duplicate active couples even if application locking is bypassed or races change timing.

The wallet initialization trigger runs in the confirmation transaction. It creates the personal and shared wallets while the participant-pair lock is held. Wallet uniqueness indexes prevent duplicate personal/shared wallet rows.

## Resolved deadlock

The prior 40P01 failures came from inconsistent lock acquisition: confirmation could lock an invitation row before another confirmation acquired participant-pair locks, while competing confirmations could later cancel the same participant invitations in the opposite row order.

The fix acquires stable participant locks before invitation/couple row locks. It does not retry blindly and it does not weaken uniqueness, RLS, or the concurrent integration test.

## Verified behavior

The integration suite now races:

- Two simultaneous confirmations of the same invitation.
- Two competing invitations accepted by the same recipient.
- Independent couple confirmations.
- Wallet initialization for newly created couples.
- Replayed and sequential relationship operations.

After the migration:

- 20/20 isolated full integration iterations passed.
- No 40P01 deadlocks occurred in those iterations.
- Each user in the tested two-couple flow remained in at most one active relationship.
- Exactly one replayed confirmation succeeded.
- Exactly one competing recipient confirmation succeeded.
- The active-pair unique index and active_members primary key prevent duplicate active state.

These are local acceptance results. The suite has not yet covered every possible hosted, high-contention, or distributed lock interleaving.
