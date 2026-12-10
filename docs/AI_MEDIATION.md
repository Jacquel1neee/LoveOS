# AI mediation

## Status

Phase 5C local infrastructure is implemented. A local Ollama provider can perform real inference in development. A Cloudflare Worker and its server-only database boundary are implemented locally and tested with mocked inference, but are not configured, deployed, or connected to the application.

## Genuine local evidence

Ollama is installed locally. Verified model for synthetic testing: `qwen3:4b`.

Real Ollama API inference returned JSON that passed the application Zod schema when JSON schema `format` was used. This proves local inference only, not hosted Cloudflare inference or production readiness.

## Consent and content

The server snapshots only perspectives where `shared=true`, hashes the canonical snapshot, and requires both partners to grant provider/model/content-bound consent. Perspective edits, sharing withdrawal, deletion, or unbinding invalidate requests and consents.

Withdrawn consent and stale snapshots are not processed or published.

Withdrawing consent redacts the stored snapshot and result, and invalidates both approvals. A new request and two new approvals are required to resume. Withdrawal cannot recall content already sent to a provider. Previously created suggestions and missions are retained separately; their cleanup is not yet implemented.

## Structured output

The provider interface validates neutral summary, both perspectives, misunderstandings, needs, communication suggestions, apology, repair tasks, shared plan, follow-up questions, safety concerns, and limitations.

Zod rejects unsupported participant types, oversized fields, HTML-like payload ambiguity, and invalid task objects. Invalid output is never converted into missions or actions.

## Phase 5D repair missions

AI repair tasks are proposals only. Each selected task becomes a `repair_ai_suggestions` row and requires both partners to approve. Only an approved suggestion can invoke the existing mission RPC.

AI output cannot assign, deduct, punish, change wallets, or create a mission automatically. Shared improvement plans store goals and linked mission IDs, not relationship-worth judgments.

## Privacy and fallback

Only local shared perspectives are sent to Ollama in development. Ollama is not enabled in production. The UI offers no-AI fallback for quota or provider failure.

Database client RPCs permit quota reservation and result publication only for `ollama-local`, not Cloudflare requests. Local client publication is disabled by default in migrations and enabled only by the local development seed; never apply that seed to hosted databases. The Worker verifies the Auth user and asks service-role-only database RPCs to check the active session, allowlist, active couple, exact provider/model/content consent and server-side quota before inference and again before publication. Local integration tests use real Auth/database and a mocked binding; hosted behavior and live inference remain unverified.

Consent is rechecked just before the provider call and again before publication. A withdrawal after the first check cannot reliably recall data already sent to a provider, but prevents publication when the database observes it. The server caps Cloudflare reservations at 20 per UTC day; quota reservations survive account deletion and are not refunded on provider failure or timeout. After a successful reservation, the Worker opportunistically marks requests processing for at least five minutes as timed out and removes prior-day quota records. If no later request occurs, cleanup is not automatic; scheduled operation remains a release requirement. The service-role credential must never reach the browser or logs.
