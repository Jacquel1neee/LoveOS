# AI provider setup

## Ollama local development

Vite proxies `/ollama` to `http://127.0.0.1:11434` in development only. The application disables Ollama inference outside a local Vite origin.

Verified local model: `qwen3:4b`.

The provider sends structured chat requests with Ollama JSON schema `format` and validates the response with Zod. A real synthetic bilingual request passed Zod validation.

No Ollama model or provider data is persisted by the browser service worker.

## Cloudflare Workers AI

`workers/ai/` contains a Worker handler and Cloudflare binding adapter with bounded input/output and Zod validation. The repair UI offers Cloudflare only when both `VITE_TRUSTED_CLOUD_AI_ENABLED=true` and a validated HTTPS `*.workers.dev/ai` endpoint are explicitly set at build time. Both are unset/disabled by default. Hosted Supabase Auth has a separate default-off production gate. The hosted Worker is configured but disabled; synthetic inference failed schema validation.

A locally tested client helper sends only a request ID and the current Auth access token; it does not send shared content or publish results. It requires an HTTPS `*.workers.dev/ai` endpoint, refuses redirects, bounds response size and request time, and surfaces quota, consent, authorization, and provider errors. The UI polls and reloads the authorized database record for results instead of trusting browser-provided output. A client timeout does not cancel server-side processing. A local integration test exercises the helper and Worker with real local Auth/PostgREST and mocked inference. The Worker reauthenticates the token, checks the active couple and both approvals for the exact provider/model/content hash, reserves quota in the database, rechecks consent before inference and publication, and never accepts a result from the browser.

Official Cloudflare setup will require:

- explicit account authorization
- a Worker binding or REST token
- current model identifier
- current free-tier allowance and terms
- hosted authentication and authorization verification
- privacy/data-retention review
- authorized deployment

The approved Worker is deployed with its backend settings in protected secret storage; AI remains disabled. No PWA deployment or real-user enrollment has occurred.

The Worker requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and an exact HTTPS `APP_ORIGIN` as server-side environment configuration. `AI_ENABLED` is explicitly `"false"` in Wrangler and the deployed handler fails closed unless deliberately enabled. The service-role key grants powerful database access: keep it in Cloudflare's secret storage, never in the browser, repository, logs or plaintext configuration. Review its blast radius and hosted grants before release. Do not enable billing.

The local Supabase seed enables client-published Ollama results **only for local development**. Migrations default that server-side setting to disabled. Never run `supabase/seed.sql` against a hosted database; client-published local results are not trustworthy. Apply the local seed when initializing a new development database or enable the setting through a local database administrator after applying migrations to an existing local volume.

Cloudflare's [pricing documentation](https://developers.cloudflare.com/workers-ai/platform/pricing/) currently describes 10,000 free Neurons per day, resetting at 00:00 UTC; requests above that fail on Workers Free, while Workers Paid can incur charges. The selected [`@cf/aisingapore/gemma-sea-lion-v4-27b-it`](https://developers.cloudflare.com/workers-ai/models/gemma-sea-lion-v4-27b-it/) model is Cloudflare-hosted, marked zero-data-retention, and described as designed for Southeast Asian languages. Its documented rates are 31,876 input and 50,488 output Neurons per million tokens. The general [JSON Mode model list](https://developers.cloudflare.com/workers-ai/features/json-mode/) does not list SEA-LION; the Worker prompts for JSON and rejects responses that fail Zod validation. Three synthetic hosted calls in English, Chinese and Malay all returned `invalid_response`. No production result was published.

A synthetic diagnostic found that SEA-LION returns the documented `choices` chat-completion envelope, often containing a fenced JSON object. The adapter now accepts a single completed assistant choice and strips only a complete JSON fence before validation; incomplete completions, extra prose and schema-invalid objects remain errors. Its prompt requests the primary language of the shared perspectives, which does not guarantee output language. Focused tests passed. The Worker remains disabled pending hosted retesting after the circuit breaker cooldown.

A separate temporary, synthetic-only JSON-mode evaluation found Llama 3.1 8B deprecated. Llama 3.3 70B returned schema-valid responses for English, Malay and two Chinese attempts, but one Chinese summary was punctuation only. It is not accepted as reliable. Any model change requires explicit model-specific consent, updated notices and further privacy, quality, quota and hosted tests; existing consent must not be reused.

The database enforces a global limit of 20 reservations per UTC day, at most 3 per user and 5 per couple, a 4 KiB canonical content limit, and 1,024 generated tokens. These are protective application caps, not a reservation of Cloudflare account capacity: use a dedicated Cloudflare account or verify that no other Workers AI workload can consume the allowance. The request budget is intentionally left below the documented daily allowance, but actual tokenization/system-prompt usage is not measured. A database circuit breaker opens after 3 provider timeouts/availability/schema failures within 10 minutes and pauses requests for 15 minutes. Do not change the Free plan or add billing as a fallback.

The binding timeout is 60 seconds; the browser request timeout is 90 seconds. Timeouts cannot recall data already sent to Cloudflare. No prompt, response, token, or provider error details are logged by the Worker; verify Cloudflare's operational metadata and retention terms before release.

## Status

| Target | Status |
|---|---|
| Local Ollama | Genuine inference verified |
| Cloudflare Worker | UI, feature flag, disabled-by-default Worker, model binding adapter and quotas implemented; local handler/database tested with mocked inference |
| Hosted production AI | Worker and secrets configured; synthetic inference reached the provider but all three SEA-LION results failed validation. Feature remains disabled. |
