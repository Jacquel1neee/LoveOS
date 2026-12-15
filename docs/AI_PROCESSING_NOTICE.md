# AI processing notice draft

**Draft; not release-ready.** The current repair UI contains a localized provider/model notice and requires users to open and review the exact snapshot before acknowledging consent. This document and UI still need privacy/legal review, contact/eligibility details and hosted verification before the feature flag may be enabled for beta users.

Only perspectives explicitly marked shared are included in a snapshot. Both partners must approve the exact content version, provider, model and output locale before processing. New requests use Cloudflare Workers AI model `@cf/meta/llama-3.3-70b-instruct-fp8-fast` with JSON Mode. Cloudflare marks it as zero-data-retention. This does not constitute a LoveOS privacy guarantee: provider terms, processing regions, operational metadata, exceptions and actual language quality must be reviewed before release. LoveOS validates structured output and checks for obvious locale/script mismatches. Synthetic hosted responses passed automated schema/language checks in `zh-CN`, `zh-TW`, `en`, and `ms`, but the output check is heuristic and still requires human review. Earlier SEA-LION requests remain bound to their original model and consent. The Worker and frontend feature flag remain disabled; no real user content has been sent in these tests.

LoveOS stores the request and validated result in the couple's shared repair record until consent withdrawal or retention cleanup. Either partner may withdraw consent. The database redacts the stored snapshot and result and prevents subsequent publication when it observes withdrawal. Data already sent to a provider cannot reliably be recalled. AI-generated suggestions or missions created earlier are separate records and are not automatically deleted by withdrawal.

AI may be inaccurate, biased or unsafe. It is not a therapist, judge, emergency responder, or substitute for professional help. It does not guarantee a valid response; requests fail closed if validation fails. Use the non-AI repair option when appropriate. Provider terms, processing location, logging and retention must be reviewed before release; do not assume provider-side deletion from local database cleanup. The draft is not approved or published, and hosted AI remains disabled.

## Owner-confirmed Beta operating settings

Confirmed on 2026-12-14.

- Operator display name: LoveOS.
- Operation: Independent individual developer.
- Initial Beta region: Malaysia.
- Minimum participant age: 18 years.
- Participation: Invitation-only and allowlisted.
- Service fee: Free (RM0).
- Public support and privacy contact:
  loveos3628@gmail.com.
- Adult mode and public community remain disabled.
- No real-money payment or cash redemption.
- Cloudflare Free plan confirmed by the owner.

These are owner-approved operational settings,
not a declaration of legal compliance.
The operator's legal identity, applicable legal
requirements, localized notices and operational
support procedures remain subject to review.

### Owner-selected AI operating policy

AI mediation requires separate, explicit
approval from both partners for the exact
shared content, model and output locale.

Selected model:
@cf/meta/llama-3.3-70b-instruct-fp8-fast

Provider: Cloudflare Workers AI.

Synthetic hosted acceptance passed:
zh-CN, zh-TW, en and ms.

AI remains disabled pending final provider,
privacy and operational release review.

Consent withdrawal cannot recall content
already transmitted to the provider.

Separate AI-derived suggestions and missions
are not automatically erased by withdrawal.

Provider references:
- https://developers.cloudflare.com/workers-ai/platform/data-usage/
- https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/
