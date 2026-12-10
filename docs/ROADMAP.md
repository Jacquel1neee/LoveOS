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

Local signup restriction, guarded account/session checks, deletion after password or email-code reauthentication, partner blocking/reporting, global sign-out, unbinding cleanup, and a service-role retention cleanup are implemented with tests. These are not production-ready: the hosted signup hook and API identity must be configured and verified, the authorization audit and cleanup/retention coverage completed, and Google-only identity behavior verified. Reports are not monitored; a scheduled cleanup Worker is prepared but disabled and undeployed, and the proposed 90-day resolved-report retention requires review. The Cloudflare AI boundary and gated UI have local mocked-provider and real local Auth/database tests, but no hosted inference. An authorized AI Worker is deployed without Supabase credentials and with AI disabled; the authorized Pages project has no application deployment. Supabase provisioning, production configuration, reviewed release policies and two-device acceptance remain outstanding. No paid services are authorized.

Local browser coverage now includes deletion with a fresh administrator-generated email code, including wrong-code rejection and signed-out state; it does not verify actual email delivery. The full standalone validation plan passed locally after this addition. Hosted email, Google-only reauthentication and physical-device behavior remain unverified.

The disabled retention Worker also invokes existing stale-AI and prior-day quota cleanup; mocked Worker and database tests passed. Scheduling and both hosted calls still need authorization, operational review and verification.

A trusted-AI request helper is now connected to the repair UI behind an unset-by-default build flag and a validated HTTPS Worker endpoint. The exact snapshot, provider/model, localized notice, review acknowledgement, two-person consent, polling, result reload, server quotas, circuit breaker and non-AI fallback are implemented locally. The Worker stays disabled by default; hosted Auth, legal notice review, hosted migrations, secrets and real inference remain release gates.

The hosted Auth client has a separate default-off production configuration gate pinned to an exact Pages origin and Supabase project. Local configuration tests are not hosted authorization or iPhone acceptance. Default Supabase SMTP is unsuitable for delivery to arbitrary beta users; a verified free email solution is still needed for recovery and deletion.

Phase 2's defined local acceptance is complete: local email authentication and recovery, owner-scoped profiles, invitation/mutual binding/unbinding, shared settings with private member preferences, mutually approved modes, pause/resume, RLS isolation, and four-user/two-couple tests. The competing-confirmation 40P01 fix passed 20 repeated integration iterations. This is not production-ready. Hosted configuration, provider OAuth/email, complete deletion/retention coverage, distributed abuse protection, exhaustive concurrency/realtime revocation, physical-device testing, and deployment review remain release gates. Profile avatars and rebinding are product backlog, not prerequisites for the local task module.

Phase 3A–3D and Phase 4A–4C are implemented for local acceptance. Phase 4B includes mutual confirmations and server-authoritative Love Coin deductions. Phase 4C includes voluntary challenge lifecycle and wheel selection. Phase 4D integrated acceptance and production gates remain. See `MISSION_SYSTEM.md`, `WALLET_SYSTEM.md`, `REWARD_SYSTEM.md`, `VOUCHER_SYSTEM.md`, `GIFT_SYSTEM.md`, `AGREEMENT_SYSTEM.md`, `DEDUCTION_SYSTEM.md`, and `PUNISHMENT_SYSTEM.md`.

Future, not required for current PWA phases: Capacitor iOS/Android packaging, Face ID, native push and haptics, camera/photo picker, home/lock-screen widgets, Live Activities, Siri Shortcuts, app shortcuts, Universal Links, native sharing, and an Apple Watch companion. Future subscription/entitlement support may cover individual and couple plans and Apple/Google billing; Love Coins remain separate from real money. No paid integration is authorized.
