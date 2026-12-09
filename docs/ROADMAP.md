# LoveOS roadmap

The authoritative feature requirements are in [`PRODUCT_SPEC.md`](PRODUCT_SPEC.md). Statuses below describe implementation, not aspiration.

| Phase | Scope | Status |
|---|---|---|
| 0 | Environment, initialization, specification, conventions | Complete |
| 1 | Responsive design system, navigation, localization, PWA shell, tests | Complete |
| 2 | Authentication, profiles, invitations, couple binding, isolation | Complete (local acceptance) |
| 3 | Missions, ratings, wallet, rewards, vouchers | In progress (3A complete locally; 3B not started) |
| 4 | Agreements, deductions, appeals, voluntary challenges | Not started |
| 5 | Repair workflows, consent-aware real AI mediation, check-ins | Not started |
| 6 | Realtime interactions, chat, moods, questions, notifications | Not started |
| 7 | Private adult architecture; release gated by legal and provider review | Not started |
| 8 | Games, shared pet/home, levels, achievements, seasonal events | Not started |
| 9 | Calendar, memories, lifestyle, finance | Not started |
| 10 | Community, moderation, admin, usage monitoring | Not started |
| 11 | Security/operational review and authorized production deployment | Not started |

Build phases incrementally. Public release must remain blocked until the applicable security, privacy, operational, and free-tier gates pass.

Phase 2's defined local acceptance is complete: local email authentication and recovery, owner-scoped profiles, invitation/mutual binding/unbinding, shared settings with private member preferences, mutually approved modes, pause/resume, RLS isolation, and four-user/two-couple tests. This is not production-ready. Hosted configuration, provider OAuth/email, account deletion, distributed abuse protection, exhaustive concurrency/realtime revocation, physical-device testing, and deployment review remain release gates. Profile avatars, blocking, rebinding, and retention/deletion policy are documented product backlog, not prerequisites for the local task module.

Phase 3A's persisted, server-authorized mission workflow is complete for local acceptance; see `MISSION_SYSTEM.md`. Phase 3B wallet/ledger, 3C marketplace/vouchers, and 3D voluntary gift-request records remain unstarted; task reward amounts must not be presented as credited balances before the wallet exists.

Future, not required for current PWA phases: Capacitor iOS/Android packaging, Face ID, native push and haptics, camera/photo picker, home/lock-screen widgets, Live Activities, Siri Shortcuts, app shortcuts, Universal Links, native sharing, and an Apple Watch companion. Future subscription/entitlement support may cover individual and couple plans and Apple/Google billing; Love Coins remain separate from real money. No paid integration is authorized.
