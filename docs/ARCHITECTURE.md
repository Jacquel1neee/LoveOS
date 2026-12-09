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
- `supabase/` and `workers/` are not yet initialized; no backend is connected.

The frontend must not be treated as an authority for balances, consent, couple membership, or other security-sensitive state. Backend-backed feature work must define authorization boundaries and tests before release.
