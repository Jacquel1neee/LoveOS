# AI provider setup

## Ollama local development

Vite proxies `/ollama` to `http://127.0.0.1:11434` in development only. The application disables Ollama inference outside a local Vite origin.

Verified local model: `qwen3:4b`.

The provider sends structured chat requests with Ollama JSON schema `format` and validates the response with Zod. A real synthetic bilingual request passed Zod validation.

No Ollama model or provider data is persisted by the browser service worker.

## Cloudflare Workers AI

`workers/ai/` contains a Cloudflare binding adapter with bounded input/output and Zod validation, tested against a mocked binding. The Worker entry point remains disabled, so the adapter is not reachable from the application and no hosted inference has been performed. Its timeout stops waiting but cannot recall a provider request already sent.

Official Cloudflare setup will require:

- explicit account authorization
- a Worker binding or REST token
- current model identifier
- current free-tier allowance and terms
- authentication verification
- privacy/data-retention review
- authorized deployment

No credentials or deployment are configured.

Cloudflare's [pricing documentation](https://developers.cloudflare.com/workers-ai/platform/pricing/) describes a free allocation of 10,000 Neurons per day, resetting at 00:00 UTC; usage beyond that requires a paid Workers plan. Its [limits documentation](https://developers.cloudflare.com/workers-ai/platform/limits/) lists a default text-generation limit of 300 requests per minute and says local Workers AI development also consumes the allowance. Recheck both before release and do not enable paid billing.

`@cf/openai/gpt-oss-20b` is a candidate free-plan model: its [official model page](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) documents the Workers AI binding and zero data retention, and it is not among the models requiring a paid billing method on the pricing page. Its suitability, actual inference, output quality, privacy terms, and availability have not been verified for LoveOS.

## Status

| Target | Status |
|---|---|
| Local Ollama | Genuine inference verified |
| Cloudflare Worker | Adapter tested with a mock; entry point disabled, no account or deployment |
| Hosted production AI | Not configured |
