# AI processing notice draft

**Not release-ready.** Present a reviewed, localized notice in the product before any hosted AI processing is enabled.

Both partners must approve the exact shared content snapshot, provider and model before processing. Only perspectives explicitly marked shared are selected; do not enter content you do not want sent to the provider. The proposed provider is Cloudflare Workers AI, model `@cf/openai/gpt-oss-20b`; the integration is not deployed or tested with hosted inference.

Either partner may withdraw consent. The local database redacts the stored snapshot and result and prevents subsequent publication when it observes withdrawal. Data already sent to a provider cannot reliably be recalled. Suggestions or missions created earlier are separate records and are not automatically deleted by withdrawal.

AI may be inaccurate, biased or unsafe. It is not a therapist, judge, emergency responder, or substitute for professional help. Use the non-AI repair option when appropriate. Provider terms, processing location, logging and retention must be reviewed before release; do not assume provider-side deletion from local database cleanup.
