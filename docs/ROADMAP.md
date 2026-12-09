# LoveOS roadmap

The authoritative feature requirements are in [`PRODUCT_SPEC.md`](PRODUCT_SPEC.md). Statuses below describe implementation, not aspiration.

| Phase | Scope | Status |
|---|---|---|
| 0 | Environment, initialization, specification, conventions | Complete |
| 1 | Responsive design system, navigation, localization, PWA shell, tests | Complete |
| 2 | Authentication, profiles, invitations, couple binding, isolation | In progress |
| 3 | Missions, ratings, wallet, rewards, vouchers | Not started |
| 4 | Agreements, deductions, appeals, voluntary challenges | Not started |
| 5 | Repair workflows, consent-aware real AI mediation, check-ins | Not started |
| 6 | Realtime interactions, chat, moods, questions, notifications | Not started |
| 7 | Private adult architecture; release gated by legal and provider review | Not started |
| 8 | Games, shared pet/home, levels, achievements, seasonal events | Not started |
| 9 | Calendar, memories, lifestyle, finance | Not started |
| 10 | Community, moderation, admin, usage monitoring | Not started |
| 11 | Security/operational review and authorized production deployment | Not started |

Build phases incrementally. Public release must remain blocked until the applicable security, privacy, operational, and free-tier gates pass.

Phase 2 now has local-only email authentication, display-name editing, invitations and mutual binding, shared couple settings with private per-member preferences, mutually approved relationship modes, per-member game pause/resume, scoped activity history, and a four-user/two-couple acceptance flow. This is still a local development implementation: full profile onboarding, broader concurrency/revocation and abuse gates, hosted configuration, account deletion, and production review remain outstanding. Phase 3 remains blocked.

Future, not required for current PWA phases: Capacitor iOS/Android packaging, Face ID, native push and haptics, camera/photo picker, home/lock-screen widgets, Live Activities, Siri Shortcuts, app shortcuts, Universal Links, native sharing, and an Apple Watch companion. Future subscription/entitlement support may cover individual and couple plans and Apple/Google billing; Love Coins remain separate from real money. No paid integration is authorized.
