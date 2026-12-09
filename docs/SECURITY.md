# Security status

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

Task rewards are not credited because no wallet or ledger exists. There are no task attachment uploads or public task feeds. Unbinding removes active-member access but retains the rows. The account-deletion FK adjustment removes couples and mission rows by cascade when their couple is deleted; a user-facing deletion flow, retention policy, export, and hosted erasure guarantees remain outstanding.

See `THREAT_MODEL.md` and the security test requirements in `PRODUCT_SPEC.md`.

Future iOS/Android builds must use platform-appropriate secure session storage and validated OAuth callbacks; do not place a service-role key in any client. Feature availability is not authorization: enforce age, consent, region, membership, and compliance restrictions on the server, even when a UI is hidden. Recheck current store policies before distribution and do not conceal prohibited functionality.

The local-only auth UI uses a local public/anon key, Supabase's verified-email configuration and PKCE, and does not use a privileged key. RLS and RPC wrappers also verify email server-side. Session persistence is in browser storage and therefore exposed to same-origin script; it is not native secure storage or XSS protection. PKCE verification and recovery links must be opened in the browser that initiated them. Login UI availability does not grant authorization. Targeted reviews of the local auth changes and the current couple settings/modes/pause changes reported no confirmed vulnerabilities. Hosted configuration, deployed roles and grants, production behavior, and downstream game-action endpoints remain unreviewed.
