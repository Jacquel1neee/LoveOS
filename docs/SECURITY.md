# Security status

No authentication or private backend data flow exists in the current phase. Therefore the application must not be described as a secure multi-user product yet.

Before Phase 2 release:

- Keep all service secrets server-side; only publish explicitly client-safe configuration.
- Enforce Supabase row-level policies and test cross-couple denial with independent users.
- Use short-lived, single-use, expiring invitations and mutually confirmed binding.
- Perform sensitive balance, reward, deduction, and consent operations transactionally on trusted services.
- Add rate limits, validation, audit events, account export/deletion, and session revocation.
- Keep private API responses and sensitive data out of service-worker caches and logs.

See `THREAT_MODEL.md` and the security test requirements in `PRODUCT_SPEC.md`.
