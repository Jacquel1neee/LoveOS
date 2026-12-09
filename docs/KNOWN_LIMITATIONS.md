# Known limitations

- Phase 1 is a frontend foundation only. There is no authentication, database, couple binding, private messaging, real-time data, AI, or production persistence.
- Profile theme and language settings are transient and reset on reload.
- PWA installation passed browser checks, but physical iPhone/Safari installation has not been verified.
- Cloud free-tier plans and terms have not been evaluated because no cloud integration is being provisioned yet.
- Full `npm audit` reports four moderate transitive advisories in the Vite PWA/Workbox build chain. `npm audit --omit=dev` reports zero production vulnerabilities. Do not use the forced downgrade npm suggests because it is incompatible with Vite 8; investigate a compatible patched upstream before release.
