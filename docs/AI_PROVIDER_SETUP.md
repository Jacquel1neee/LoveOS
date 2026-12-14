# AI provider setup

## Ollama local development

Vite proxies `/ollama` to `http://127.0.0.1:11434` in development only. The application disables Ollama inference outside a local Vite origin.

Verified local model: `qwen3:4b`.

The provider sends structured chat requests with Ollama JSON schema `format` and validates the response with Zod. A real synthetic bilingual request passed Zod validation.

No Ollama model or provider data is persisted by the browser service worker.

## Cloudflare Workers AI

`workers/ai/` contains a Worker handler and Cloudflare binding adapter with bounded input/output and Zod validation. The repair UI offers Cloudflare only when both `VITE_TRUSTED_CLOUD_AI_ENABLED=true` and a validated HTTPS `*.workers.dev/ai` endpoint are explicitly set at build time. Both are unset/disabled by default. Hosted Supabase Auth has a separate default-off production gate. The hosted Worker and secrets are configured but disabled. A bounded synthetic hosted run with the final prompt passed schema, locale and automated language checks for all four supported locales, including semantic spot checks of each summary and repair-task sample. The Worker was restored to `AI_ENABLED=false` and the endpoint returned HTTP 503. Cloudflare account analytics reported 587.1 Neurons across four inferences during the current UTC day, and the account subscriptions API returned no subscriptions. Workers AI Free provides a 10,000-Neuron daily allowance. Application reservations do not measure provider consumption. Human privacy, disclosure and locale review remain release gates.

A locally tested client helper sends only a request ID and the current Auth access token; it does not send shared content or publish results. It requires an HTTPS `*.workers.dev/ai` endpoint, refuses redirects, bounds response size and request time, and surfaces quota, consent, authorization, and provider errors. The UI polls and reloads the authorized database record for results instead of trusting browser-provided output. A client timeout does not cancel server-side processing. A local integration test exercises the helper and Worker with real local Auth/PostgREST and mocked inference. The Worker reauthenticates the token, checks the active couple and both approvals for the exact provider/model/content hash/output locale, reserves quota in the database, rechecks consent before inference and publication, and never accepts a result from the browser.

Output language is selected from the UI locale and normalized to exactly `zh-CN`, `zh-TW`, `en`, or `ms`. The database stores this on the immutable request and each partner's consent, and displays the language before consent. The Worker reads it from the authorized database reservation and uses a fixed locale-specific instruction; arbitrary client instructions are never accepted. A hosted diagnostic traced the English and Malay failures to the old per-field marker heuristic, not provider JSON/schema output. That heuristic was replaced with script checks for Chinese and bounded language identification for English/Malay. The latest controlled English and Malay requests completed with schema-valid results and coherent summary/task samples; the earlier Simplified and Traditional Chinese requests also passed. The classifier is heuristic and requires human language review. No provider content is logged; authenticated failures now expose only a low-cardinality category such as `language_validation`.

Official Cloudflare setup will require:

- explicit account authorization
- a Worker binding or REST token
- current model identifier
- current free-tier allowance and terms
- hosted authentication and authorization verification
- privacy/data-retention review
- authorized deployment

The approved Worker is deployed with its backend settings in protected secret storage; AI remains disabled. A restricted Pages preview exists at `https://beta-staging.loveos-2fs.pages.dev`; it is not a functional Beta. No production PWA deployment or real-user enrollment has occurred.

The Worker requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and an exact HTTPS `APP_ORIGIN` as server-side environment configuration. `AI_ENABLED` is explicitly `"false"` in Wrangler and the deployed handler fails closed unless deliberately enabled. The service-role key grants powerful database access: keep it in Cloudflare's secret storage, never in the browser, repository, logs or plaintext configuration. Review its blast radius and hosted grants before release. Do not enable billing.

The local Supabase seed enables client-published Ollama results **only for local development**. Migrations default that server-side setting to disabled. Never run `supabase/seed.sql` against a hosted database; client-published local results are not trustworthy. Apply the local seed when initializing a new development database or enable the setting through a local database administrator after applying migrations to an existing local volume.

Cloudflare's [pricing documentation](https://developers.cloudflare.com/workers-ai/platform/pricing/) currently describes 10,000 free Neurons per day, resetting at 00:00 UTC; requests above that fail on Workers Free, while Workers Paid can incur charges. New requests are evaluating [`@cf/meta/llama-3.3-70b-instruct-fp8-fast`](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/), which Cloudflare lists as zero-data-retention and supports in [JSON Mode](https://developers.cloudflare.com/workers-ai/features/json-mode/). Its documented rates are 26,668 input and 204,805 output Neurons per million tokens. The application retains 20-global/3-user/5-couple daily caps, 4 KiB canonical input and 1,024 output-token caps; a conservative max-token estimate remains below the Free daily allowance, but account-wide capacity is shared and not reserved.

The prior SEA-LION v4 27B model is also listed as zero-data-retention and Southeast-Asia focused, but is not on Cloudflare's JSON Mode list. After explicit locale instructions and validation, SEA-LION results remained inconsistent, so new requests now use model-specific consent for Llama 3.3; existing SEA-LION requests remain pinned to SEA-LION. Hosted testing first traced English/Malay failures to the local language-marker heuristic. With the replacement detector, English and Malay each returned `completed`, matching locale, and schema-valid results; summary and repair-task samples were coherent. Earlier `zh-CN` and `zh-TW` requests also passed. The final prompt also passed the bounded hosted run in all four locales, including summary/task spot checks. The Worker was restored to disabled and returned HTTP 503. Synthetic users, allowlist entries, AI request rows, and today’s orphan quota reservations were removed; a hosted read-only check confirmed 0/20 application reservations. Cloudflare account analytics reported 587.1 Neurons across four inferences during the current UTC day; the account subscriptions endpoint returned no subscriptions, while the billable-usage plan endpoint returned HTTP 403. The exact Workers plan is not independently confirmed. This is provider consumption, separate from the 0/20 application reservations. The model is not approved for user access until human output review, privacy disclosure and account headroom gates pass.

A synthetic diagnostic found that SEA-LION returns the documented `choices` chat-completion envelope, often containing a fenced JSON object. The adapter now accepts a single completed assistant choice and strips only a complete JSON fence before validation; incomplete completions, extra prose, schema-invalid objects, and clearly wrong-language output remain errors. Focused local tests cover locale propagation, Chinese script distinction, Malay and English rejection for non-English requests. Migrations binding locale and model-specific consent (62 and 63) are applied to the hosted project.

Historical pre-hosted JSON-mode evaluation found Llama 3.1 8B deprecated and one Llama 3.3 Chinese summary unusable. The current model-specific hosted evaluation and its English/Malay validator correction are recorded above. The new technical-label prompt rule passed the bounded final-prompt hosted retest in all four locales. The candidate remains gated on owner privacy review, human language review, and account-wide Free-tier headroom. Existing consent is not reused across model changes.

The database enforces a global limit of 20 reservations per UTC day, at most 3 per user and 5 per couple, a 4 KiB canonical content limit, and 1,024 generated tokens. These are protective application caps, not a reservation of Cloudflare account capacity: use a dedicated Cloudflare account or verify that no other Workers AI workload can consume the allowance. The request budget is intentionally left below the documented daily allowance, but actual tokenization/system-prompt usage is not measured. A database circuit breaker opens after 3 provider timeouts/availability/schema failures within 10 minutes and pauses requests for 15 minutes. Do not change the Free plan or add billing as a fallback.

The binding timeout is 60 seconds; the browser request timeout is 90 seconds. Timeouts cannot recall data already sent to Cloudflare. No prompt, response, token, or provider error details are logged by the Worker; verify Cloudflare's operational metadata and retention terms before release.

## Status

| Target | Status |
|---|---|
| Local Ollama | Genuine inference verified |
| Cloudflare Worker | UI, feature flag, disabled-by-default Worker, model binding adapter and quotas implemented; local handler/database tested with mocked inference |
| Hosted production AI | Worker and secrets configured; migrations 62/63 applied; the final-prompt synthetic run passed schema/language checks and semantic spot checks in all four locales. Test fixtures and same-day orphan reservations were cleaned; hosted query confirmed 0/20 application reservations. Cloudflare account analytics returned 587.1 Neurons across four inferences today; the account subscriptions endpoint returned no subscriptions. Worker remains disabled pending human privacy/provider review and output review. |
