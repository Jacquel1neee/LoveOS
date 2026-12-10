# Free-tier policy

This workspace has not provisioned Cloudflare AI or configured a paid provider. No account billing state has been inspected; do not activate paid billing.

Ollama is a local development provider only and does not require a paid API. The development machine must remain available for inference.

The server-enforced Cloudflare AI caps are 20 global, 3 per user, and 5 per couple per UTC day. Each request accepts at most 4 KiB of canonical shared content and requests at most 1,024 output tokens. Cloudflare currently documents 10,000 free Neurons per day; the selected model's rates are 31,876 input and 50,488 output Neurons per million tokens. These request caps estimate a margin but cannot guarantee the account-wide limit because tokenization and other account workloads are outside the application's control. Keep the Worker disabled until an authorized, dedicated Free account and quotas are verified. No paid billing or fallback is permitted.

When unavailable or exhausted, the UI labels the state and offers non-AI repair exercises; it never upgrades, purchases resources, or uses a paid fallback.

Before Cloudflare deployment, reverify current official free-tier quotas, model availability, privacy/retention, commercial-use terms, binding configuration, and account requirements. Requests above the Workers Free daily allowance fail; do not move the account to Workers Paid to recover them.
