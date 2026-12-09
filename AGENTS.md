# Instructions for coding agents

Before changing code, read `docs/PRODUCT_SPEC.md`, `docs/ROADMAP.md`, and `docs/PROGRESS.md`, then read the relevant architecture, security, and feature documents.

## Project rules

- Implement one roadmap phase at a time; do not make a superficial pass over every module.
- Preserve existing user work and inspect files before replacing them.
- Do not claim features, data persistence, security properties, tests, or deployments that have not been implemented and verified.
- Keep development fixtures separate from real user data. Never present local browser storage as a production database.
- Do not expose unfinished security-sensitive features, disable access controls, or commit secrets.
- No paid services or public deployment without explicit authorization.
- Preserve the shared PWA/backend architecture for future Capacitor distribution; do not add native packaging or paid services prematurely.
- Platform flags are never authorization. Enforce sensitive restrictions server-side and never use flags to conceal functionality from reviewers.
- Keep privacy, mutual consent, and accessible mobile behavior as product requirements.
- Use TypeScript strict checks, the existing formatter/linter, and focused tests.
- Update `docs/PROGRESS.md` and the relevant feature documentation with changes and actual validation results.

## Code organization

- Route-level views belong in `src/pages/`.
- Shared layout and navigation belong in `src/layouts/` and `src/components/`.
- Cross-cutting configuration belongs in `src/config/`; local interface preferences belong in `src/stores/`.
- Keep translated user-facing text in `src/locales/`.
- Do not add a backend integration until its authentication, authorization, privacy, and environment configuration are documented and testable.
