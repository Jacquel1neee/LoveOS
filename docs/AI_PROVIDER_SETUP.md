# AI provider setup

## Ollama local development

Vite proxies `/ollama` to `http://127.0.0.1:11434` in development only. The application disables Ollama inference outside a local Vite origin.

Verified local model: `qwen3:4b`.

The provider sends structured chat requests with Ollama JSON schema `format` and validates the response with Zod. A real synthetic bilingual request passed Zod validation.

No Ollama model or provider data is persisted by the browser service worker.

## Cloudflare Workers AI

`workers/ai/` contains a Worker handler and Cloudflare binding adapter with bounded input/output and Zod validation. Local tests use real local Supabase Auth/PostgREST and a mocked AI binding; no hosted inference has been performed. The Worker is not configured, deployed, routed, or connected to the application UI. Its timeout stops waiting but cannot recall a provider request already sent.

A locally tested client helper can invoke the trusted Worker with the current Auth access token and a request ID only; it does not send shared content or publish results. It requires an HTTPS `*.workers.dev/ai` endpoint, refuses redirects, bounds response size and request time, and surfaces errors. The caller must reload the authorized database record for the result rather than treating the response as a result. A client timeout does not cancel server-side processing; reload the request state before considering a retry. A local integration test routes the helper to the Worker handler with real local Auth/PostgREST and mocked inference. This helper is not wired to the UI or production configuration; an eventual custom route requires a separately reviewed endpoint policy.

Official Cloudflare setup will require:

- explicit account authorization
- a Worker binding or REST token
- current model identifier
- current free-tier allowance and terms
- hosted authentication and authorization verification
- privacy/data-retention review
- authorized deployment

No credentials or deployment are configured.

The Worker requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and an exact HTTPS `APP_ORIGIN` as server-side environment configuration. The service-role key grants powerful database access: keep it in Cloudflare's secret storage, never in the browser, repository, logs or plaintext configuration. Review its blast radius and hosted grants before release. The Wrangler configuration does not enable a workers.dev route. Do not deploy or enable billing without authorization.

The local Supabase seed enables client-published Ollama results **only for local development**. Migrations default that server-side setting to disabled. Never run `supabase/seed.sql` against a hosted database; client-published local results are not trustworthy. Apply the local seed when initializing a new development database or enable the setting through a local database administrator after applying migrations to an existing local volume.

Cloudflare's [pricing documentation](https://developers.cloudflare.com/workers-ai/platform/pricing/) describes a free allocation of 10,000 Neurons per day, resetting at 00:00 UTC; usage beyond that requires a paid Workers plan. Its [limits documentation](https://developers.cloudflare.com/workers-ai/platform/limits/) lists a default text-generation limit of 300 requests per minute and says local Workers AI development also consumes the allowance. Recheck both before release and do not enable paid billing.

`@cf/openai/gpt-oss-20b` is a candidate free-plan model: its [official model page](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) documents the Workers AI binding and zero data retention, and it is not among the models requiring a paid billing method on the pricing page. Its suitability, actual inference, output quality, privacy terms, and availability have not been verified for LoveOS.

## Status

| Target | Status |
|---|---|
| Local Ollama | Genuine inference verified |
| Cloudflare Worker | Local handler and database boundary tested with mocked inference; no hosted configuration or deployment |
| Hosted production AI | Not configured |
