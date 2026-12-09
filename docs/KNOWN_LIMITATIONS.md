# Known limitations

- The frontend remains a Phase 1 foundation. Local Supabase authentication and couple RLS have been tested, but registration, profile editing, invitations, binding, unbinding, and relationship modes have no application UI or hosted backend.
- The initial migration is not production-ready: account-level invitation throttling is not distributed/IP abuse prevention; concurrency, audit, retention, recovery/deletion, and realtime revocation require further design and testing.
- No private messaging, AI, or production data persistence exists.
- Profile theme and language settings are transient and reset on reload.
- The manifest and offline shell passed Chromium checks, but installation on a physical iPhone/Safari has not been verified.
- Cloud free-tier plans and terms have not been evaluated because no cloud integration is being provisioned yet.
- Full `npm audit` reports four moderate transitive advisories in the Vite PWA/Workbox build chain. `npm audit --omit=dev` reports zero production vulnerabilities. Do not use the forced downgrade npm suggests because it is incompatible with Vite 8; investigate a compatible patched upstream before release.

The four reported affected packages are `vite-plugin-pwa`, `workbox-build`, `glob` (11.1.0), and `minimatch` (10.2.6); the two upstream packages inherit the latter advisories. The underlying reports are [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4). They concern build-time traversal, ignore matching, or glob processing; no untrusted glob inputs are currently used. Workbox requires glob 11, for which npm has no patched 11.x release. Recheck upstream fixes and audit before release.
