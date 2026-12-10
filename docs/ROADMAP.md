# LoveOS roadmap

The authoritative feature requirements are in [`PRODUCT_SPEC.md`](PRODUCT_SPEC.md). Statuses below describe implementation, not aspiration.

| Phase | Scope | Status |
|---|---|---|
| 0 | Environment, initialization, specification, conventions | Complete |
| 1 | Responsive design system, navigation, localization, PWA shell, tests | Complete |
| 2 | Authentication, profiles, invitations, couple binding, isolation | Complete (local acceptance) |
| 3 | Missions, ratings, wallet, rewards, vouchers, external gifts | In progress (3A, 3B, 3C-1, 3C-2, 3C-3, and 3D complete for local acceptance) |
| 4 | Agreements, deductions, appeals, voluntary challenges | In progress (4A complete for local acceptance; 4B/4C/4D queued) |
| 5 | Repair workflows, consent-aware real AI mediation, check-ins | Not started |
| 6 | Realtime interactions, chat, moods, questions, notifications | Not started |
| 7 | Private adult architecture; release gated by legal and provider review | Not started |
| 8 | Games, shared pet/home, levels, achievements, seasonal events | Not started |
| 9 | Calendar, memories, lifestyle, finance | Not started |
| 10 | Community, moderation, admin, usage monitoring | Not started |
| 11 | Security/operational review and authorized production deployment | Not started |

Build phases incrementally. Public release must remain blocked until the applicable security, privacy, operational, and free-tier gates pass.

Phase 2's defined local acceptance is complete: local email authentication and recovery, owner-scoped profiles, invitation/mutual binding/unbinding, shared settings with private member preferences, mutually approved modes, pause/resume, RLS isolation, and four-user/two-couple tests. The competing-confirmation 40P01 fix passed 20 repeated integration iterations. This is not production-ready. Hosted configuration, provider OAuth/email, account deletion, distributed abuse protection, exhaustive concurrency/realtime revocation, physical-device testing, and deployment review remain release gates. Profile avatars, blocking, rebinding, and retention/deletion policy are documented product backlog, not prerequisites for the local task module.

Phase 3A missions and Phase 3B wallet/ledger are complete for local acceptance; Phase 3C-1 adds the reward catalog, editable templates, and couple reward management. Phase 3C-2 adds atomic redemptions, reservations, stock accounting, lazy expiration, and refunds. Phase 3C-3 adds atomically issued inventory and supported voucher consumption. Phase 3D adds voluntary MYR external gift-request workflows with no real-money transfer. See `MISSION_SYSTEM.md`, `WALLET_SYSTEM.md`, `REWARD_SYSTEM.md`, `VOUCHER_SYSTEM.md`, and `GIFT_SYSTEM.md`. Historical completed tasks were not rewarded retroactively.

Future, not required for current PWA phases: Capacitor iOS/Android packaging, Face ID, native push and haptics, camera/photo picker, home/lock-screen widgets, Live Activities, Siri Shortcuts, app shortcuts, Universal Links, native sharing, and an Apple Watch companion. Future subscription/entitlement support may cover individual and couple plans and Apple/Google billing; Love Coins remain separate from real money. No paid integration is authorized.
