# Security status

The application UI has no authentication or private backend data flow. Phase 2 includes a locally tested Supabase Auth/database foundation, but it is not connected to the UI or a hosted project and must not be described as a production-ready secure multi-user product.

Before Phase 2 release:

- Keep all service secrets server-side; only publish explicitly client-safe configuration.
- Extend the locally tested row-level policies with cross-couple, concurrency, and realtime-revocation tests for every private resource.
- Build UI and complete abuse protection around the locally tested short-lived, single-use invitations and mutual confirmation.
- Perform sensitive balance, reward, deduction, and consent operations transactionally on trusted services.
- Add distributed/IP-aware rate limits, validation, audit events, account export/deletion, and session revocation. The current per-account invitation attempt counter is only one layer.
- Keep private API responses and sensitive data out of service-worker caches and logs.

See `THREAT_MODEL.md` and the security test requirements in `PRODUCT_SPEC.md`.

Future iOS/Android builds must use platform-appropriate secure session storage and validated OAuth callbacks; do not place a service-role key in any client. Feature availability is not authorization: enforce age, consent, region, membership, and compliance restrictions on the server, even when a UI is hidden. Recheck current store policies before distribution and do not conceal prohibited functionality.
