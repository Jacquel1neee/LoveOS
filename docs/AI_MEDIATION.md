# AI mediation

## Status

Phase 5C local infrastructure is implemented. A local Ollama provider can perform real inference in development. Cloudflare Workers AI is an unconfigured adapter boundary and is not deployed.

## Genuine local evidence

Ollama is installed locally. Verified model for synthetic testing: `qwen3:4b`.

Real Ollama API inference returned JSON that passed the application Zod schema when JSON schema `format` was used. This proves local inference only, not hosted Cloudflare inference or production readiness.

## Consent and content

The server snapshots only perspectives where `shared=true`, hashes the canonical snapshot, and requires both partners to grant provider/model/content-bound consent. Perspective edits, sharing withdrawal, deletion, or unbinding invalidate requests and consents.

Withdrawn consent and stale snapshots are not processed or published.

## Structured output

The provider interface validates neutral summary, both perspectives, misunderstandings, needs, communication suggestions, apology, repair tasks, shared plan, follow-up questions, safety concerns, and limitations.

Zod rejects unsupported participant types, oversized fields, HTML-like payload ambiguity, and invalid task objects. Invalid output is never converted into missions or actions.

## Privacy and fallback

Only local shared perspectives are sent to Ollama in development. Ollama is not enabled in production. The UI offers no-AI fallback for quota or provider failure.
