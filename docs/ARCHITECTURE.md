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
- `supabase/`: local configuration, draft Phase 2 migration, and database security tests; not connected to the app.
- `workers/` is not initialized; no hosted backend is connected.

The frontend must not be treated as an authority for balances, consent, couple membership, or other security-sensitive state. Backend-backed feature work must define authorization boundaries and tests before release.

## Cross-platform direction

Keep domain logic independent of browser and Capacitor APIs; expose platform capabilities through explicit interfaces with unavailable fallbacks rather than simulated success. The PWA remains the only target implemented today. Future Capacitor iOS and Android clients must use the same authenticated backend and data model; native OAuth redirects, secure session persistence, deep links, app lifecycle, and platform-specific permission handling require dedicated adapters and tests before native release. See `CROSS_PLATFORM.md` and `PLATFORM_FEATURE_FLAGS.md`.

Phase 2 uses Supabase Auth and Postgres RLS. Only a public project URL and publishable/anon key belong in the frontend; service-role keys never do. Authentication and couple membership are established by the server, not client flags. Web sessions use an explicitly injected browser storage adapter; future native clients must inject secure native storage and validate their OAuth callback scheme. The local auth config requires email verification, refresh-token rotation, and at least eight characters in passwords. Google and Apple providers are not configured. Enable private UI only after the actual backend and cross-couple tests pass.

The local authentication UI is restricted to Vite development mode with a loopback Supabase URL. It uses Supabase Auth's PKCE flow and browser-local session storage for persistence across refreshes; this is credential storage, not a database, and remains accessible to same-origin JavaScript. Production and native storage, redirect allowlists, CSP, and XSS protections need separate review. Password recovery uses a dedicated callback and never sends passwords to the application server. No service-role key is used in the client. A basic development-only couple UI polls authorized RPCs; it does not implement realtime or production-ready private content.
