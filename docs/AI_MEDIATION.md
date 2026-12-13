# AI mediation

## Status

Phase 5C local infrastructure is implemented. A local Ollama provider can perform real inference in development. The Cloudflare Worker, server-only database boundary, consent-review UI and build-time feature gate are deployed/configured for the existing hosted project. Migrations through 63 are applied, and bounded synthetic Llama 3.3 inference passed schema/language checks for all four supported locales. The Worker and UI remain disabled pending owner privacy/provider review and Free-tier headroom confirmation.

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

Only local shared perspectives are sent to Ollama in development. Ollama is not enabled in production. Cloudflare requests require an explicitly configured endpoint and feature flag, and the UI presents the provider/model, localized processing notice, exact snapshot, a review acknowledgement, two provider/model/content-version approvals, request status, and a non-AI fallback. Results are reloaded from Supabase; the browser never submits AI result content.

Database client RPCs permit quota reservation and result publication only for `ollama-local`, not Cloudflare requests. Local client publication is disabled by default in migrations and enabled only by the local development seed; never apply that seed to hosted databases. The Worker defaults to `AI_ENABLED=false` and verifies the Auth user, active session, allowlist, active couple, exact provider/model/locale/content consent and server-side quota before inference and again before publication. New requests use `@cf/meta/llama-3.3-70b-instruct-fp8-fast` with JSON Mode and server-side schema/language checks. Previously consented SEA-LION requests remain pinned to `@cf/aisingapore/gemma-sea-lion-v4-27b-it`; a model change never reuses their consent. The old English/Malay marker-list validator caused false rejections; after replacing it with language identification, synthetic hosted English and Malay requests completed successfully. Earlier Chinese requests passed. A final prompt rule now also forbids raw `partner_a`/`partner_b` identifiers in user-facing text and still needs bounded hosted verification. Current database reservations are 0/20 for the UTC day, but account-wide Workers AI Neuron usage and Free plan status have not been checked; no further inference is authorized by the current acceptance state.

The database caps Cloudflare reservations at 20 per UTC day, 3 per user and 5 per couple; it rejects canonical snapshots above 4 KiB, and the provider adapter limits output to 1,024 tokens and validates all fields with Zod. Three provider timeouts/availability/schema failures within 10 minutes open a 15-minute circuit breaker. These controls do not meter other workloads on the Cloudflare account or guarantee a particular token count; isolate the account and remain on the Free plan. Consent is rechecked immediately before the provider call and before publication. A withdrawal after the first check cannot reliably recall data already sent to the provider, but prevents publication when the database observes it. Quota reservations are not refunded on provider failure or timeout. Stale processing jobs and prior-day request and per-user/couple quota rows are removed by the cleanup RPC; its scheduled Worker remains disabled and no hosted schedule is active. The service-role credential must never reach the browser or logs.
