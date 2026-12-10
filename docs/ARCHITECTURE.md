# Architecture

## Target

React + TypeScript + Vite PWA client; Supabase Auth/PostgreSQL/Realtime/Storage; PostgreSQL transactions and RPCs for trusted business operations; Cloudflare Workers for protected endpoints and AI mediation; Cloudflare Pages for static hosting.

## Current implementation

- `src/main.tsx`: React entry point and TanStack Query client.
- `src/App.tsx`: route table.
- `src/layouts/`: shared application layout and responsive navigation.
- `src/pages/`: route-level shell views.
- `src/locales/`: i18next resources.
- `src/stores/`: transient client preferences only.
- `src/config/`: cross-route navigation metadata.
- `supabase/`: local configuration, migrations, and database security tests. The dedicated hosted Free project is migrated without development seeds; signup and anonymous access are disabled and the configured allowlist is empty. The PWA's hosted Auth client remains disabled pending release checks.
- `workers/ai/` contains a trusted Worker handler and AI adapter with a fail-closed enable switch. The repair UI is connected behind a build-time feature flag and validated Worker endpoint; it sends only a request ID and Auth token, and displays the authorized database result. The hosted Worker has protected backend configuration and is disabled. Initial synthetic inference exposed a response-envelope defect; the corrected adapter still requires hosted and multilingual verification.

The frontend must not be treated as an authority for balances, consent, couple membership, or other security-sensitive state. Backend-backed feature work must define authorization boundaries and tests before release.

## Cross-platform direction

Keep domain logic independent of browser and Capacitor APIs; expose platform capabilities through explicit interfaces with unavailable fallbacks rather than simulated success. The PWA remains the only target implemented today. Future Capacitor iOS and Android clients must use the same authenticated backend and data model; native OAuth redirects, secure session persistence, deep links, app lifecycle, and platform-specific permission handling require dedicated adapters and tests before native release. See `CROSS_PLATFORM.md` and `PLATFORM_FEATURE_FLAGS.md`.

Phase 2 uses Supabase Auth and Postgres RLS. Only a public project URL and publishable/anon key belong in the frontend; service-role keys never do. Authentication and couple membership are established by the server, not client flags. Web sessions use an explicitly injected browser storage adapter; future native clients must inject secure native storage and validate their OAuth callback scheme. The local auth config requires email verification, refresh-token rotation, and at least eight characters in passwords. Google and Apple providers are not configured. Enable private UI only after the actual backend and cross-couple tests pass.

Development authentication remains restricted to a loopback Supabase URL. A separate production client is disabled by default; its explicit build gate pins an HTTPS Pages origin and Supabase project and rejects recognized privileged keys. This client-side gate is not authorization, and hosted login must remain disabled until server and release checks pass. Both paths use Supabase Auth's PKCE flow and browser-local session storage for persistence across refreshes; this is credential storage, not a database, and remains accessible to same-origin JavaScript. Hosted and native storage, redirect allowlists, CSP, and XSS protections need separate review. Password recovery uses a dedicated callback and never sends passwords to the application server.

The local-only couple UI polls authorized RPCs for invitation/binding status, shared settings, active modes, approval proposals, per-member pause/resume, and activity history. Couple-wide settings are updated through a verified-member RPC; member-specific nickname/title fields are stored separately and only returned to that member. Mode changes require the other member's approval. Pause state is per member, resume requires partner approval, and a server-side capability RPC fails closed and blocks disallowed game actions while either member is paused.

Phase 3A adds an independently testable mission feature under `src/features/missions/`, with route views in `src/pages/` and translations in `src/locales/`. RLS scopes reads to active couple membership; clients cannot write mission tables directly. Verified-account security-definer RPCs validate task roles, active modes, permission-lead restrictions, transitions, and scores. The local mission slice does not implement file uploads, recurrence jobs, realtime updates, hosted services, or native adapters. See `MISSION_SYSTEM.md`; hosted grants and release behavior remain unverified.

Phase 3B adds `src/features/wallet/`, the `/wallet` route, and localized home balance summaries. Wallet balances are read from the database, never browser storage. Authenticated clients can only read RLS-authorized wallet/ledger rows; gifts and shared contributions use verified RPCs, while mission completion credits the assigned member's personal wallet in the same database transaction.

Phase 3C-1 adds `src/features/rewards/`, the lazy `/rewards` route, four-language catalog and management UI, and `couple_rewards`/`reward_templates` tables. Catalog reads are RLS-scoped; create/import/update/duplicate/enable/archive operations use verified RPCs, not client table writes. The shared action guard enforces designated reward-manager authority, active Mission/RPG mode, and pause state.

Phase 3C-2 adds `reward_redemptions` and atomic reservation/settlement/refund RPCs. Phase 3C-3 adds `love_inventory_items` and usage history, settlement-triggered issuance, and `/inventory`. Retry and unsupported effects are intentionally unavailable. Real-money, native packages, and external gift requests are not implemented. See `REWARD_SYSTEM.md` and `VOUCHER_SYSTEM.md`; hosted grants and release behavior remain unverified.
