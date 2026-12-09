# Initial threat model

## Assets

Account credentials, couple membership, private conversations, relationship-repair records, consent, media, and future wallet/financial records.

## Trust boundaries

The browser is untrusted. Couple membership and client state are not authorization. Supabase policies and trusted Workers/RPCs must enforce access on every request.

## Threats to address before private features

- Cross-couple record access through missing or incorrect row-level policies.
- Invitation replay, guessing, unauthorized acceptance, and stale membership after unbinding.
- Client-side balance or approval tampering and duplicate submissions.
- Private data leaked by logs, analytics, caches, exports, or notification previews.
- AI processing without explicit, current, withdrawable consent.
- Abuse through automation, spam, or resource exhaustion.

Local pgTAP and Auth/PostgREST tests exercise verified-account checks, initial profile isolation, invitation checks, two-couple isolation, unbinding, and one competing-confirmation scenario. They do not prove protection against distributed abuse, all concurrency edge cases, realtime revocation, or leakage in future private features. Browser session tokens are exposed to same-origin scripts; PKCE links are bound to the initiating browser. No hosted backend has been tested.
