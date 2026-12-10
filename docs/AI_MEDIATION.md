# AI mediation

## Status

Phase 5C local infrastructure is implemented. A local Ollama provider can perform real inference in development. The Cloudflare Workers AI binding adapter has mock tests, but its Worker entry point remains disabled and it is not deployed.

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

Database client RPCs permit quota reservation and result publication only for `ollama-local`, not Cloudflare requests. This prevents those RPCs from publishing Cloudflare-labeled results, but local clients can still submit fabricated local results; therefore this is not a production trust boundary. The Cloudflare Worker remains disabled until a trusted publication path is implemented and verified.
