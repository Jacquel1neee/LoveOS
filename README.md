# LoveOS

**Our Love. Our Rules. Our World.**

LoveOS is a mobile-first relationship, lifestyle, and shared-growth PWA. The complete product requirements are preserved in [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md).

## Local development

Requirements: Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

The app currently provides the Phase 1 responsive shell, five working navigation routes, theme selection, four interface languages, and an installable offline application shell. Authentication, couple binding, and persistent private data are not implemented yet; the UI makes no claim that they are available.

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
