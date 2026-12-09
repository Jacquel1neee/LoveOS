# Known limitations

- Local-development-only registration, email verification, login, password reset, display-name editing, invitation, binding, a basic partner view, and unbinding are implemented. Shared settings, modes and a complete dashboard remain unimplemented; no hosted backend is connected.
- Invitation state is polled every five seconds, not realtime. A partner's previously displayed data can remain on screen until the next successful refresh; already downloaded content cannot be remotely erased. This local view must not be used for sensitive shared content.
- Invitation links use a URL fragment; a signed-out recipient must sign in and reopen the link. Links to the loopback development server do not work on other devices. Codes are shown only immediately after creation and cannot be recovered after reload.
- The production build currently emits a non-fatal Vite warning for a JavaScript chunk over 500 kB. Code-splitting has not been evaluated.
- The migrations are not production-ready: account-level invitation throttling is not distributed/IP abuse prevention; broader concurrency, audit, retention, account deletion, and realtime revocation require further design and testing.
- The original confirmation function locks an invitation row before acquiring participant advisory locks, then cancels other invitation rows. Stable advisory-lock ordering alone does not establish that all interleavings are deadlock-free. PostgreSQL may abort a transaction on deadlock; exhaustive concurrent-operation tests and a lock-order review remain release blockers.
- No private messaging, AI, or production data persistence exists.
- Profile theme and language settings are transient and reset on reload.
- The manifest and offline shell passed Chromium checks, but installation on a physical iPhone/Safari has not been verified.
- Cloud free-tier plans and terms have not been evaluated because no cloud integration is being provisioned yet.
- Full `npm audit` reports four moderate transitive advisories in the Vite PWA/Workbox build chain. `npm audit --omit=dev` reports zero production vulnerabilities. Do not use the forced downgrade npm suggests because it is incompatible with Vite 8; investigate a compatible patched upstream before release.

The four reported affected packages are `vite-plugin-pwa`, `workbox-build`, `glob` (11.1.0), and `minimatch` (10.2.6); the two upstream packages inherit the latter advisories. The underlying reports are [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), and [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4). They concern build-time traversal, ignore matching, or glob processing; no untrusted glob inputs are currently used. Workbox requires glob 11, for which npm has no patched 11.x release. Recheck upstream fixes and audit before release.

The current audit reports `glob <=14.0.5` and `minimatch 7.0.0–11.0.7` as affected ranges. Mitigate in the interim by restricting build inputs to trusted repository files, not invoking glob on untrusted patterns, and running builds with least privilege. Review a compatible upstream fix and reassess this build-chain exposure before release; a clean production audit is not a security guarantee.
