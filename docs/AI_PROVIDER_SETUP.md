# AI provider setup

## Ollama local development

Vite proxies `/ollama` to `http://127.0.0.1:11434` in development only. The application disables Ollama inference outside a local Vite origin.

Verified local model: `qwen3:4b`.

The provider sends structured chat requests with Ollama JSON schema `format` and validates the response with Zod. A real synthetic bilingual request passed Zod validation.

No Ollama model or provider data is persisted by the browser service worker.

## Cloudflare Workers AI

`workers/ai/` contains a disabled Cloudflare adapter. It is not deployed and performs no inference.

Official Cloudflare setup will require:

- explicit account authorization
- a Worker binding or REST token
- current model identifier
- current free-tier allowance and terms
- authentication verification
- privacy/data-retention review
- authorized deployment

No credentials or deployment are configured.

## Status

| Target | Status |
|---|---|
| Local Ollama | Genuine inference verified |
| Cloudflare Worker | Adapter present, no account or deployment |
| Hosted production AI | Not configured |
