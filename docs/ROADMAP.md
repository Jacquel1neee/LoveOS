# LoveOS roadmap

The authoritative feature requirements are in [`PRODUCT_SPEC.md`](PRODUCT_SPEC.md). Statuses below describe implementation, not aspiration.

| Phase | Scope | Status |
|---|---|---|
| 0 | Environment, initialization, specification, conventions | Complete |
| 1 | Responsive design system, navigation, localization, PWA shell, tests | Complete |
| 2 | Authentication, profiles, invitations, couple binding, isolation | Complete (local acceptance) |
| 3 | Missions, ratings, wallet, rewards, vouchers, external gifts | In progress (3A, 3B, 3C-1, 3C-2, 3C-3, and 3D complete for local acceptance) |
| 4 | Agreements, deductions, appeals, voluntary challenges | Complete (4A, 4B, 4C, and 4D local acceptance) |
| 5 | Repair workflows, consent-aware real AI mediation, check-ins | Complete for local acceptance (5A–5D); hosted Cloudflare AI verification remains a release gate |
| 6 | Realtime interactions, chat, moods, questions, notifications | Not started |
| 7 | Private adult architecture; release gated by legal and provider review | Not started |
| 8 | Games, shared pet/home, levels, achievements, seasonal events | Not started |
| 9 | Calendar, memories, lifestyle, finance | Not started |
| 10 | Community, moderation, admin, usage monitoring | Not started |
| 11 | Security/operational review and authorized production deployment | Not started |

Build phases incrementally. Public release must remain blocked until the applicable security, privacy, operational, and free-tier gates pass.

## Private Beta preparation (in progress; not a new product phase)

The dedicated Supabase Free project is linked and migrated through migration 63 without seeds. Signup and anonymous sign-ins are disabled and the allowlist is empty; selected hosted account/session, two-couple isolation, mission, wallet, blocking, unbinding and password-reauthenticated deletion paths have synthetic evidence, but the hosted before-user-created hook remains unverified. Gmail SMTP is configured but authentication failed during delivery verification. Google OAuth authorization redirects to the correct provider callback, but no identity login has completed. Reports are not monitored; the retention Worker is disabled and undeployed, and the proposed 90-day period requires review. Synthetic Llama 3.3 JSON Mode passed schema/language checks for all four locales across bounded runs; AI stays disabled for the final prompt check and privacy/quota review. A restricted Pages preview exists with Auth and AI disabled; production origin currently returns 404. Usable email delivery, complete authorization and cleanup review, reviewed release policies, and two-device acceptance remain outstanding. No paid services are authorized.

Local browser coverage now includes deletion with a fresh administrator-generated email code, including wrong-code rejection and signed-out state; it does not verify actual email delivery. The full standalone validation plan passed locally after this addition. Hosted email, Google-only reauthentication and physical-device behavior remain unverified.

The disabled retention Worker also invokes existing stale-AI and prior-day quota cleanup; mocked Worker and database tests passed. Scheduling and both hosted calls still need authorization, operational review and verification.

A trusted-AI request helper is connected to the repair UI behind an unset-by-default build flag and a validated HTTPS Worker endpoint. The exact snapshot, provider/model/locale-bound consent, localized notice, review acknowledgement, two-person consent, polling, result reload, server quotas, circuit breaker and non-AI fallback are implemented. Hosted tests exercised consent denial and withdrawal. After replacing the brittle English/Malay marker heuristic, all four locales passed bounded schema/language checks. The Worker remains disabled pending final prompt verification, legal/privacy review, account-wide quota headroom and complete hosted authorization.

The hosted Auth client has a separate default-off production configuration gate pinned to an exact Pages origin and Supabase project. Local configuration tests are not hosted authorization or iPhone acceptance. Default Supabase SMTP is unsuitable for delivery to arbitrary beta users; a verified free email solution is still needed for recovery and deletion.

Phase 2's defined local acceptance is complete: local email authentication and recovery, owner-scoped profiles, invitation/mutual binding/unbinding, shared settings with private member preferences, mutually approved modes, pause/resume, RLS isolation, and four-user/two-couple tests. The competing-confirmation 40P01 fix passed 20 repeated integration iterations. This is not production-ready. Hosted configuration, provider OAuth/email, complete deletion/retention coverage, distributed abuse protection, exhaustive concurrency/realtime revocation, physical-device testing, and deployment review remain release gates. Profile avatars and rebinding are product backlog, not prerequisites for the local task module.

Phase 3A–3D and Phase 4A–4C are implemented for local acceptance. Phase 4B includes mutual confirmations and server-authoritative Love Coin deductions. Phase 4C includes voluntary challenge lifecycle and wheel selection. Phase 4D integrated acceptance and production gates remain. See `MISSION_SYSTEM.md`, `WALLET_SYSTEM.md`, `REWARD_SYSTEM.md`, `VOUCHER_SYSTEM.md`, `GIFT_SYSTEM.md`, `AGREEMENT_SYSTEM.md`, `DEDUCTION_SYSTEM.md`, and `PUNISHMENT_SYSTEM.md`.

Future, not required for current PWA phases: Capacitor iOS/Android packaging, Face ID, native push and haptics, camera/photo picker, home/lock-screen widgets, Live Activities, Siri Shortcuts, app shortcuts, Universal Links, native sharing, and an Apple Watch companion. Future subscription/entitlement support may cover individual and couple plans and Apple/Google billing; Love Coins remain separate from real money. No paid integration is authorized.
