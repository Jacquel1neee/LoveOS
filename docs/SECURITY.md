# Security status

Private Beta signup is locally restricted by an Auth hook backed by a private allowlist. It must be separately enabled and verified in hosted Supabase; it does not prevent already-created users from signing in, revoke their tokens, or prevent email changes. Production account authorization and revocation remain release blockers. On local unbinding, pending reward reservations are reconciled and AI request snapshots/results are redacted; other private data and AI-derived suggestions remain retained. Do not describe this as complete deletion or erasure.

Development mode connects authentication, display-name profiles, invitations, couple settings, mutually approved relationship modes, pause/resume, and activity history to local Supabase only. Hosted backend integration and production release remain unavailable. This is not a production-ready secure multi-user product.

Before Phase 2 release:

- Keep all service secrets server-side; only publish explicitly client-safe configuration.
- Extend the locally tested row-level policies with broader cross-couple, concurrency, and realtime-revocation tests for every private resource.
- Build UI and complete abuse protection around the locally tested short-lived, single-use invitations and mutual confirmation.
- Perform sensitive balance, reward, deduction, and consent operations transactionally on trusted services.
- Add distributed/IP-aware rate limits, validation, audit events, account export/deletion, and session revocation. The current per-account invitation attempt counter is only one layer.
- Keep private API responses and sensitive data out of service-worker caches and logs.

Invitation links place the bearer code in a URL fragment rather than a query string. Share them only with the intended partner; possession permits preview and acceptance, subject to server-side verification, throttling and later creator confirmation. Preview shows a display name rather than email. The partner view polls rather than subscribing to realtime; it is unsuitable for sensitive shared content or instantaneous client-side revocation.

Shared settings are updated through verified-member RPCs; couple name, dates, and theme are shared, while nickname and role label are member-scoped. Mode changes require the other active member's approval, and Adult Mode is rejected by the database RPC. Pause state and its reason are member-scoped; resume requires partner approval. A server-side capability RPC fails closed for unknown actions and blocks supported game capabilities while either member is paused. These controls are covered by local pgTAP and four-user browser acceptance tests but do not constitute production authorization review.

A targeted review of the local invitation RPCs and UI, followed by review of fragment handling and the home summary, reported no confirmed exploitable vulnerabilities. Signed-in pages remove the token fragment after reading it; a signed-out page retains the fragment while prompting for sign-in. Hosted privileges and deployment behavior have not been reviewed.

Phase 3A mission records are couple-scoped and read through RLS. Direct authenticated table writes are revoked; verified-account RPCs validate creator/assignee roles, active mission/rpg mode, permission-lead authority, current task state, checklist completion, extension/dispute inputs, and rating scores. Ratings are calculated in the database. Couple pause blocks new work and review actions while still allowing submission of already-started work and permitted decline/cancel/expiry actions. Cross-couple isolation and former-member denial are covered locally; this does not establish hosted RLS or production security.

A targeted read-only security review of the local Phase 3A mission changes found no confirmed vulnerabilities. It did not verify concurrent duplicate completion under simultaneous sessions, hosted Supabase grants/deployment, or a complete account-deletion and retention workflow; keep these as release gates.

Phase 3B wallet and ledger operations are server-authoritative. Wallets start at zero; authenticated clients have no direct wallet/ledger writes. RLS scopes personal wallet reads to the owner, shared wallet reads to active couple members, and ledger reads to visible wallets. Gifts and shared contributions require a verified active member, approved Mission/RPG mode, unpaused participation, valid recipient and bounded amount; they lock the relevant couple and wallets, reject overdrafts, require idempotency keys, and append paired signed records atomically. Mission base reward and the approved review bonus are credited to the assignee in the same transaction that completes the reviewed task; duplicate settlement is prevented. Existing completed missions are not backfilled. Unbinding removes active-member access but retains the couple's wallet records. Account deletion can cascade couple-linked wallet records, but a user-facing deletion flow, retention policy, export, and hosted erasure guarantees remain outstanding.

Wallet behavior has local pgTAP coverage for RLS/direct-write denial, verified-member/mode/pause checks, zero balances, idempotency, ledger reconciliation, transfer caps, reward atomicity, and cross-couple/former-member denial. A local integration test races two overspending transfers and verifies only one can debit. This does not establish hosted grants, external deployment behavior, load-scale concurrency, or production readiness.

A targeted read-only security review of the Phase 3B wallet changes found no confirmed vulnerabilities. Hosted Supabase grants/RLS and deployment behavior, a complete account-deletion workflow, and retention guarantees were not reviewed and remain release gates.

Phase 3C-1 reward management uses verified security-definer RPCs and RLS-scoped reads; authenticated clients cannot directly write either reward table. The database applies manager, active-mode, pause, active-membership, input, stock/date, and consent-term checks. The reward-manager action guard now denies `reward.create` and `reward.manage` to a non-lead when `permission_lead` is assigned, while allowing both members when no lead is assigned. A previously identified omission in that guard was corrected in the Phase 3C-1 migration and has local regression coverage. The targeted Phase 3C-1 security review found no remaining vulnerabilities. Redemption, wallet debit, and stock reservation are not implemented. Hosted Supabase configuration and deployment remain release gates.

Couple confirmation now uses a stable participant-pair lock order and revalidates invitation/couple state after locking. An active-pair unique index and active-member primary key reduce replay and race exposure. The integration suite tests replayed confirmation and competing invitations; 20 repeated fresh-fixture iterations passed without a deadlock.

Phase 3C-2 reward redemptions are server-authoritative. Reservation, settlement, refund, and stock changes execute in the same database transaction; direct writes are revoked; RLS scopes redemption reads to the active couple. Requesters reserve balance and stock, responsible partners accept/reject/submit, and requesters confirm. Duplicate settlement/refund is prevented by state and row locks. Lazy expiration releases reservations idempotently. Pause blocks new redemption obligations; unbinding revokes active-member access. Hosted RLS/grants and exhaustive concurrency remain unverified.

A scoped security review identified that accept, submit, and confirm could otherwise operate on an old redemption after rebinding if a former participant joined another couple. Migration `20261209170000_reward_redemption_rebind_guard.sql` corrected this by requiring the redemption couple to match `public.my_couple()`. A follow-up review found no remaining vulnerabilities in the rebind guard scope.

Phase 3C-3 Love Inventory is couple-scoped and owner-scoped. Settlement issuance is atomic and idempotent; consumption requires active ownership and rejects duplicate use. A refund revokes available source inventory and records usage history in the same transaction. A follow-up security review found no remaining vulnerabilities in the refund-revocation scope.

Phase 3D external gift requests are couple-scoped and role-scoped. Payer, recipient, and requester identities are validated against the active couple. Direct writes and transfer operations are absent; marking paid and acknowledging are status-only RPCs. Rejection and cancellation are voluntary and add no Love Coin or relationship penalty. A scoped security review found no confirmed vulnerabilities.

Phase 4A Love Rules use mutual approval and immutable versions. Phase 4B deductions require equal two-party confirmation amounts and enforce expiry, limits, and reserved-balance separation. The scoped reviews corrected premature supersession and amount/expiry issues. Phase 4C challenges are voluntary and owner/role scoped; a follow-up review found no confirmed vulnerabilities.

Phase 5A reconciliation sessions are couple-scoped. Perspectives remain private unless explicitly shared, and RLS prevents the partner from reading unshared drafts. The scoped repair review found no confirmed vulnerabilities. AI is not configured or claimed.

Phase 5C local AI infrastructure requires both partners to consent to the exact shared snapshot. Editing, unsharing, or deleting perspectives invalidates consent and redacts snapshots/results. The provider is restricted to local development; Cloudflare has no credentials or deployment.

Phase 5D AI suggestions require mutual approval before the existing mission service creates a task. AI output cannot change wallet, deduction, punishment, or mission state directly. Hosted mission and AI behavior remain unverified.

Phase 4A Love Rules use couple-scoped RLS and verified RPCs. The creator submits and records the creator approval, while the partner must independently decide. Amendment drafts leave the active source agreement active until mutual approval. The scoped review identified and corrected premature supersession. Cross-couple and former-member access are denied.

See `THREAT_MODEL.md` and the security test requirements in `PRODUCT_SPEC.md`.

Future iOS/Android builds must use platform-appropriate secure session storage and validated OAuth callbacks; do not place a service-role key in any client. Feature availability is not authorization: enforce age, consent, region, membership, and compliance restrictions on the server, even when a UI is hidden. Recheck current store policies before distribution and do not conceal prohibited functionality.

The local-only auth UI uses a local public/anon key, Supabase's verified-email configuration and PKCE, and does not use a privileged key. RLS and RPC wrappers also verify email server-side. Session persistence is in browser storage and therefore exposed to same-origin script; it is not native secure storage or XSS protection. PKCE verification and recovery links must be opened in the browser that initiated them. Login UI availability does not grant authorization. Targeted reviews of the local auth changes and the current couple settings/modes/pause changes reported no confirmed vulnerabilities. Hosted configuration, deployed roles and grants, production behavior, and downstream game-action endpoints remain unreviewed.
