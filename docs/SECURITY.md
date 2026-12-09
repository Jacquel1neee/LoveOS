# Security status

Development mode connects authentication, display-name profiles and a basic invitation/partner view to local Supabase only. Hosted backend integration, shared private content and production release remain unavailable. This is not a production-ready secure multi-user product.

Before Phase 2 release:

- Keep all service secrets server-side; only publish explicitly client-safe configuration.
- Extend the locally tested row-level policies with cross-couple, concurrency, and realtime-revocation tests for every private resource.
- Build UI and complete abuse protection around the locally tested short-lived, single-use invitations and mutual confirmation.
- Perform sensitive balance, reward, deduction, and consent operations transactionally on trusted services.
- Add distributed/IP-aware rate limits, validation, audit events, account export/deletion, and session revocation. The current per-account invitation attempt counter is only one layer.
- Keep private API responses and sensitive data out of service-worker caches and logs.

Invitation links place the bearer code in a URL fragment rather than a query string. Share them only with the intended partner; possession permits preview and acceptance, subject to server-side verification, throttling and later creator confirmation. Preview shows a display name rather than email. The partner view polls rather than subscribing to realtime; it is unsuitable for sensitive shared content or instantaneous client-side revocation.

A targeted review of the local invitation RPCs and UI, followed by review of fragment handling and the home summary, reported no confirmed exploitable vulnerabilities. Signed-in pages remove the token fragment after reading it; a signed-out page retains the fragment while prompting for sign-in. Hosted privileges and deployment behavior have not been reviewed.

See `THREAT_MODEL.md` and the security test requirements in `PRODUCT_SPEC.md`.

Future iOS/Android builds must use platform-appropriate secure session storage and validated OAuth callbacks; do not place a service-role key in any client. Feature availability is not authorization: enforce age, consent, region, membership, and compliance restrictions on the server, even when a UI is hidden. Recheck current store policies before distribution and do not conceal prohibited functionality.

The local-only auth UI uses a local public/anon key, Supabase's verified-email configuration and PKCE, and does not use a privileged key. RLS and RPC wrappers also verify email server-side. Session persistence is in browser storage and therefore exposed to same-origin script; it is not native secure storage or XSS protection. PKCE verification and recovery links must be opened in the browser that initiated them. Login UI availability does not grant authorization. A targeted review of the local auth changes and verification migration reported no vulnerabilities; hosted configuration and production behavior were not reviewed.
