# LoveOS

**Our Love. Our Rules. Our World.**

LoveOS is a mobile-first relationship, lifestyle, and shared-growth PWA. The complete product requirements are preserved in [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md).

## Local development

Requirements: Node.js 22.12+, npm, Docker, and a running Docker daemon for local authentication.

```sh
npm install
npm run dev:full
```

Open `http://127.0.0.1:5173/` and use `http://127.0.0.1:54324/` for local verification and reset emails. Open each PKCE link in the same browser that requested it. Local registration, login, reset and display-name editing use the local Supabase database. Couple binding UI and the private dashboard are not implemented. Auth is deliberately disabled in production builds. `npm run dev` starts only the public shell.

Use `npm run dev:backend:stop` to stop the local backend while preserving its data. No cloud account or paid service is required.

## Validation

```sh
npm run lint
npm run typecheck
npm run test
npx playwright install chromium  # one-time browser setup
npm run test:security
npm run test:e2e
npm run build
```

See [`docs/PROGRESS.md`](docs/PROGRESS.md) for verified scope, limitations, and the next phase.

## Local Phase 2 backend tests

With Docker running, `npm run dev:backend` starts the local services. Run `npm run test:db` and `npm run test:integration`; the latter creates and removes temporary local accounts. `npm run test:e2e` includes local authentication and requires the local stack. Never use hosted project credentials in these tests.
